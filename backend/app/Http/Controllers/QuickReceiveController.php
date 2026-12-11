<?php

namespace App\Http\Controllers;

use App\Models\Item;
use App\Models\Category;
use App\Models\StockBatch;
use App\Models\SerializedAsset;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * Combined "create catalog item + receive stock" workflow, for use when no
 * dedicated supply/receiving personnel exist to run the two-step process.
 */
class QuickReceiveController extends Controller
{
    /**
     * Resolve the starting sequence number for PPE numbers once per (category, year)
     * so we avoid running repeated database queries inside unit-creation loops.
     */
    private function resolveStartingPpeSequence(Category $category, string $year): int
    {
        $subMajor = $category->sub_major_account_code ?? '05';
        $glCode = $category->gl_account_code ?? '03';
        $prefixPattern = sprintf('%s-%s-%s-', $year, $subMajor, $glCode);

        $last = SerializedAsset::where('ppe_number', 'LIKE', $prefixPattern . '%')
            ->orderBy('id', 'desc')
            ->lockForUpdate()
            ->first();

        if ($last && $last->ppe_number) {
            $parts = explode('-', $last->ppe_number);
            if (isset($parts[3]) && is_numeric($parts[3])) {
                return intval($parts[3]) + 1;
            }
        }

        return 1;
    }

    /**
     * Format a single PPE candidate and advance the sequence only if already taken.
     */
    private function claimNextPpeNumber(Category $category, string $year, int &$seq): string
    {
        $subMajor = $category->sub_major_account_code ?? '05';
        $glCode = $category->gl_account_code ?? '03';
        $prefixPattern = sprintf('%s-%s-%s-', $year, $subMajor, $glCode);

        do {
            $candidate = sprintf('%s%04d-NIR CHD', $prefixPattern, $seq);
            $seq++;
        } while (SerializedAsset::where('ppe_number', $candidate)->exists());

        return $candidate;
    }

    public function store(Request $request)
    {
        $envelope = $request->validate([
            'item_mode' => 'required|in:new,existing',
            'item_id' => 'required_if:item_mode,existing|nullable|exists:items,id',
            'category_id' => 'required_if:item_mode,new|nullable|exists:categories,id',
            'name' => 'required_if:item_mode,new|nullable|string|max:255',
            'brand' => 'nullable|string|max:255',
            'specifications' => 'nullable|string|max:255',
            'type' => 'nullable|string|max:255',
            'unit_of_measure' => 'required_if:item_mode,new|nullable|string|max:50',
            'tracking_type' => 'required_if:item_mode,new|nullable|in:asset,consumable',
            'reorder_level' => 'nullable|integer|min:0',
            'estimated_useful_life' => 'nullable|string|max:255',
            'image' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:5120',

            'unit_cost' => 'required|numeric|min:0',
            'arrival_date' => 'nullable|date',
            'quantity' => 'required|integer|min:1',
        ]);

        $item = $envelope['item_mode'] === 'existing'
            ? Item::with('category')->findOrFail($envelope['item_id'])
            : null;

        $trackingType = $item?->tracking_type ?? $envelope['tracking_type'] ?? null;
        $assetFields = null;

        if ($trackingType === 'asset') {
            $hasSerial = filter_var($request->input('has_serial_number', true), FILTER_VALIDATE_BOOLEAN);
            $qty = (int) $envelope['quantity'];

            // Enforce matching count, uniqueness within payload, and uniqueness in DB when scanning serials
            $assetFields = $request->validate([
                'has_property_number' => 'required|boolean',
                'has_serial_number' => 'nullable|boolean',
                'serial_numbers' => $hasSerial
                    ? "required|array|size:{$qty}"
                    : 'nullable|array',
                'serial_numbers.*' => 'nullable|string|max:255|distinct|unique:serialized_assets,serial_number',
                'model' => 'nullable|string|max:255',
                'manufacturer_name' => 'nullable|string|max:255',
                'country_of_origin' => 'nullable|string|max:255',
            ]);

            $assetFields['has_serial_number'] = $hasSerial;
        }

        // Parse arrival date via Carbon for consistent year/month/day extraction
        $parsedDate = !empty($envelope['arrival_date'])
            ? Carbon::parse($envelope['arrival_date'])
            : Carbon::now();
        $arrivalDate = $parsedDate->toDateString();
        $year = $parsedDate->format('Y');
        $month = $parsedDate->format('m');
        $day = $parsedDate->format('d');

        $uploadedImagePath = null;

        try {
            return DB::transaction(function () use ($request, $envelope, $assetFields, $item, $trackingType, $year, $month, $day, $arrivalDate, &$uploadedImagePath) {
                $reorderLevel = ($trackingType === 'consumable')
                    ? ($envelope['reorder_level'] ?? 5)
                    : 1;

                $estimatedUsefulLife = ($trackingType === 'asset')
                    ? ($envelope['estimated_useful_life'] ?? null)
                    : null;

                // --- Step 1: resolve or create the catalog item ---
                if ($envelope['item_mode'] === 'new') {
                    if ($request->hasFile('image')) {
                        $uploadedImagePath = $request->file('image')->store('items', 'public');
                    }

                    $category = Category::findOrFail($envelope['category_id']);
                    $item = Item::create([
                        'category_id' => $envelope['category_id'],
                        'item_code' => $this->generateItemCode($category),
                        'name' => $envelope['name'],
                        'brand' => $envelope['brand'] ?? null,
                        'specifications' => $envelope['specifications'] ?? null,
                        'type' => $envelope['type'] ?? null,
                        'unit_of_measure' => $envelope['unit_of_measure'],
                        'reorder_level' => $reorderLevel,
                        'tracking_type' => $envelope['tracking_type'],
                        'estimated_useful_life' => $estimatedUsefulLife,
                        'image_path' => $uploadedImagePath,
                    ]);
                    $item->setRelation('category', $category);
                }

                // --- Step 2: receive stock against that item ---
                if ($trackingType === 'consumable') {
                    $lastBatch = StockBatch::whereYear('created_at', $year)
                        ->whereMonth('created_at', $month)
                        ->whereDay('created_at', $day)
                        ->orderBy('id', 'desc')
                        ->lockForUpdate()
                        ->first();

                    $nextSeq = 1;
                    if ($lastBatch && $lastBatch->iar_number) {
                        $parts = explode('-', $lastBatch->iar_number);
                        $nextSeq = intval(end($parts)) + 1;
                    }
                    $iarNumber = sprintf("IAR-%s-%s-%s-%03d", $year, $month, $day, $nextSeq);

                    $batch = StockBatch::create([
                        'item_id' => $item->id,
                        'iar_number' => $iarNumber,
                        'received_date' => $arrivalDate,
                        'quantity_on_hand' => $envelope['quantity'],
                        'unit_cost' => $envelope['unit_cost'],
                    ]);

                    return response()->json([
                        'message' => "Item and stock recorded successfully ({$iarNumber}).",
                        'item' => $item->load('category'),
                        'batch' => $batch,
                    ], 201);
                }

                // --- Asset branch ---
                $nextPropertySeq = $this->nextPropertySequence((bool) ($assetFields['has_property_number'] ?? false), $year);
                // Fetch starting PPE sequence once before looping over units
                $nextPpeSeq = $this->resolveStartingPpeSequence($item->category, $year);

                $createdAssets = [];
                $quantity = (int) $envelope['quantity'];
                $hasSerials = $assetFields['has_serial_number'] ?? true;
                $serialList = $assetFields['serial_numbers'] ?? [];

                for ($i = 0; $i < $quantity; $i++) {
                    $propertyNumber = null;
                    if ($assetFields['has_property_number'] ?? false) {
                        $propertyNumber = sprintf("DOH NIR-%s-%04d", $year, $nextPropertySeq);
                        $nextPropertySeq++;
                    }

                    $serial = $hasSerials ? ($serialList[$i] ?? null) : null;
                    $ppeNumber = $this->claimNextPpeNumber($item->category, $year, $nextPpeSeq);

                    $createdAssets[] = SerializedAsset::create([
                        'item_id' => $item->id,
                        'serial_number' => $serial,
                        'property_number' => $propertyNumber,
                        'ppe_number' => $ppeNumber,
                        'model' => $assetFields['model'] ?? null,
                        'manufacturer_name' => $assetFields['manufacturer_name'] ?? null,
                        'country_of_origin' => $assetFields['country_of_origin'] ?? null,
                        'unit_cost' => $envelope['unit_cost'],
                        'status' => 'Available',
                        'quantity_on_hand' => 1,
                    ]);
                }

                if ($envelope['item_mode'] === 'existing' && !empty($estimatedUsefulLife)) {
                    $item->update(['estimated_useful_life' => $estimatedUsefulLife]);
                }

                return response()->json([
                    'message' => count($createdAssets) . ' asset unit(s) recorded under item "' . $item->name . '".',
                    'item' => $item->load('category'),
                    'assets' => $createdAssets,
                ], 201);
            });
        } catch (\Exception $e) {
            // Clean up uploaded file safely without masking the original failure
            if ($uploadedImagePath) {
                try {
                    if (Storage::disk('public')->exists($uploadedImagePath)) {
                        Storage::disk('public')->delete($uploadedImagePath);
                    }
                } catch (\Throwable $cleanupEx) {
                    Log::warning('Failed to remove uploaded image after error: ' . $cleanupEx->getMessage());
                }
            }

            // Log full details internally; return a generic message to prevent internal data leaks
            Log::error('Quick receive failed: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to process receiving entry.'], 500);
        }
    }

    private function generateItemCode(Category $category): string
    {
        $year = Carbon::now()->format('Y');

        $cleanedName = preg_replace('/[^a-zA-Z]/', '', $category->name);
        $catPrefix = strtoupper(substr($cleanedName, 0, 3));
        if (strlen($catPrefix) < 3) {
            $catPrefix = str_pad($catPrefix, 3, 'X', STR_PAD_RIGHT);
        }

        $fullPrefix = sprintf("NIR CHD-%s-%s-", $catPrefix, $year);

        $lastItem = Item::where('item_code', 'LIKE', $fullPrefix . '%')
            ->orderBy('id', 'desc')
            ->lockForUpdate()
            ->first();

        $nextSeq = 1;
        if ($lastItem && $lastItem->item_code) {
            $parts = explode('-', $lastItem->item_code);
            $nextSeq = intval(end($parts)) + 1;
        }

        return sprintf('%s%05d', $fullPrefix, $nextSeq);
    }

    public function storeBundle(Request $request)
    {
        $validated = $request->validate([
            'sets' => 'required|integer|min:1',
            'arrival_date' => 'nullable|date',
            'main' => 'required|array',
            'main.item_mode' => 'required|in:new,existing',
            'main.item_id' => 'required_if:main.item_mode,existing|nullable|exists:items,id',
            'main.category_id' => 'required_if:main.item_mode,new|nullable|exists:categories,id',
            'main.name' => 'required_if:main.item_mode,new|nullable|string|max:255',
            'main.brand' => 'nullable|string|max:255',
            'main.specifications' => 'nullable|string|max:255',
            'main.type' => 'nullable|string|max:255',
            'main.unit_of_measure' => 'required_if:main.item_mode,new|nullable|string|max:50',
            'main.estimated_useful_life' => 'nullable|string|max:255',
            'main.unit_cost' => 'required|numeric|min:0',
            'main.has_property_number' => 'required|boolean',
            'main.has_serial_number' => 'sometimes|boolean',
            'main.model' => 'nullable|string|max:255',
            'main.manufacturer_name' => 'nullable|string|max:255',
            'main.country_of_origin' => 'nullable|string|max:255',
            'main.image' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:5120',

            'peripherals' => 'nullable|array',
            'peripherals.*.item_mode' => 'required|in:new,existing',
            'peripherals.*.item_id' => 'required_if:peripherals.*.item_mode,existing|nullable|exists:items,id',
            'peripherals.*.category_id' => 'required_if:peripherals.*.item_mode,new|nullable|exists:categories,id',
            'peripherals.*.name' => 'required_if:peripherals.*.item_mode,new|nullable|string|max:255',
            'peripherals.*.brand' => 'nullable|string|max:255',
            'peripherals.*.specifications' => 'nullable|string|max:255',
            'peripherals.*.type' => 'nullable|string|max:255',
            'peripherals.*.unit_of_measure' => 'required_if:peripherals.*.item_mode,new|nullable|string|max:50',
            'peripherals.*.estimated_useful_life' => 'nullable|string|max:255',
            'peripherals.*.unit_cost' => 'required|numeric|min:0',
            'peripherals.*.has_property_number' => 'required|boolean',
            'peripherals.*.has_serial_number' => 'sometimes|boolean',
            'peripherals.*.model' => 'nullable|string|max:255',
            'peripherals.*.manufacturer_name' => 'nullable|string|max:255',
            'peripherals.*.country_of_origin' => 'nullable|string|max:255',
            'peripherals.*.image' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:5120',
        ]);

        $sets = (int) $validated['sets'];
        $mainHasSerial = $request->boolean('main.has_serial_number', true);

        $serialRules = $request->validate([
            'main.serial_numbers' => $mainHasSerial
                ? 'required|array|size:' . $sets
                : 'nullable|array',
            'main.serial_numbers.*' => 'nullable|string|max:255|distinct|unique:serialized_assets,serial_number',
            'peripherals.*.serial_numbers' => 'nullable|array',
            'peripherals.*.serial_numbers.*' => 'nullable|string|max:255|distinct|unique:serialized_assets,serial_number',
        ]);

        if (!empty($validated['peripherals']) && !$validated['main']['has_property_number']) {
            return response()->json([
                'error' => 'A bundle requires the main item to have a property number, so peripherals have something to attach to.'
            ], 422);
        }

        $parsedDate = !empty($validated['arrival_date'])
            ? Carbon::parse($validated['arrival_date'])
            : Carbon::now();
        $year = $parsedDate->format('Y');

        $newlyUploadedPaths = [];

        try {
            return DB::transaction(function () use ($request, $validated, $serialRules, $sets, $year, $mainHasSerial, &$newlyUploadedPaths) {
                $mainInput = $validated['main'];
                $mainFile = $request->file('main.image');
                $mainItem = $this->resolveItem($mainInput, $mainFile, $newlyUploadedPaths);

                $mainSeq = $this->nextPropertySequence((bool) $mainInput['has_property_number'], $year);
                // Resolve starting PPE sequence once for the main item
                $mainPpeSeq = $this->resolveStartingPpeSequence($mainItem->category, $year);
                $createdMain = [];

                for ($i = 0; $i < $sets; $i++) {
                    $propertyNumber = null;
                    if ($mainInput['has_property_number']) {
                        $propertyNumber = sprintf("DOH NIR-%s-%04d", $year, $mainSeq);
                        $mainSeq++;
                    }

                    $serial = $mainHasSerial ? ($serialRules['main']['serial_numbers'][$i] ?? null) : null;
                    $ppeNumber = $this->claimNextPpeNumber($mainItem->category, $year, $mainPpeSeq);

                    $createdMain[] = SerializedAsset::create([
                        'item_id' => $mainItem->id,
                        'serial_number' => $serial,
                        'property_number' => $propertyNumber,
                        'ppe_number' => $ppeNumber,
                        'model' => $mainInput['model'] ?? null,
                        'manufacturer_name' => $mainInput['manufacturer_name'] ?? null,
                        'country_of_origin' => $mainInput['country_of_origin'] ?? null,
                        'unit_cost' => $mainInput['unit_cost'],
                        'status' => 'Available',
                        'quantity_on_hand' => 1,
                    ]);
                }

                if (!empty($mainInput['estimated_useful_life'])) {
                    $mainItem->update(['estimated_useful_life' => $mainInput['estimated_useful_life']]);
                }

                $createdPeripherals = [];
                foreach ($validated['peripherals'] ?? [] as $pIndex => $peripheralInput) {
                    $peripheralFile = $request->file("peripherals.{$pIndex}.image");
                    $peripheralItem = $this->resolveItem($peripheralInput, $peripheralFile, $newlyUploadedPaths);
                    $pHasSerial = $peripheralInput['has_serial_number'] ?? true;
                    $peripheralSerials = $serialRules['peripherals'][$pIndex]['serial_numbers'] ?? [];

                    $pSeq = $this->nextPropertySequence((bool) $peripheralInput['has_property_number'], $year);
                    // Resolve starting PPE sequence once for this peripheral component
                    $pPpeSeq = $this->resolveStartingPpeSequence($peripheralItem->category, $year);

                    for ($i = 0; $i < $sets; $i++) {
                        $propertyNumber = null;
                        if ($peripheralInput['has_property_number']) {
                            $propertyNumber = sprintf("DOH NIR-%s-%04d", $year, $pSeq);
                            $pSeq++;
                        }

                        $pSerial = $pHasSerial ? ($peripheralSerials[$i] ?? null) : null;
                        $ppeNumber = $this->claimNextPpeNumber($peripheralItem->category, $year, $pPpeSeq);

                        $createdPeripherals[] = SerializedAsset::create([
                            'item_id' => $peripheralItem->id,
                            'serial_number' => $pSerial,
                            'property_number' => $propertyNumber,
                            'ppe_number' => $ppeNumber,
                            'model' => $peripheralInput['model'] ?? null,
                            'manufacturer_name' => $peripheralInput['manufacturer_name'] ?? null,
                            'country_of_origin' => $peripheralInput['country_of_origin'] ?? null,
                            'unit_cost' => $peripheralInput['unit_cost'],
                            'status' => 'Available',
                            'quantity_on_hand' => 1,
                            'attached_to' => $createdMain[$i]->property_number,
                        ]);
                    }
                    if (!empty($peripheralInput['estimated_useful_life'])) {
                        $peripheralItem->update(['estimated_useful_life' => $peripheralInput['estimated_useful_life']]);
                    }
                }

                return response()->json([
                    'message' => "{$sets} bundle(s) successfully received.",
                    'main' => $createdMain,
                    'peripherals' => $createdPeripherals,
                ], 201);
            });
        } catch (\Exception $e) {
            foreach ($newlyUploadedPaths as $path) {
                try {
                    if (Storage::disk('public')->exists($path)) {
                        Storage::disk('public')->delete($path);
                    }
                } catch (\Throwable $cleanupEx) {
                    Log::warning('Failed to remove bundle image after error: ' . $cleanupEx->getMessage());
                }
            }

            // Log full details internally; return a generic message to prevent internal data leaks
            Log::error('Quick receive bundle failed: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to process bundle delivery.'], 500);
        }
    }

    private function resolveItem(array $componentInput, $file = null, array &$newlyUploadedPaths = []): Item
    {
        if ($componentInput['item_mode'] === 'existing') {
            return Item::with('category')->findOrFail($componentInput['item_id']);
        }

        $category = Category::findOrFail($componentInput['category_id']);

        $imagePath = null;
        if ($file) {
            $imagePath = $file->store('items', 'public');
            $newlyUploadedPaths[] = $imagePath;
        }

        $item = Item::create([
            'category_id' => $componentInput['category_id'],
            'item_code' => $this->generateItemCode($category),
            'name' => $componentInput['name'],
            'brand' => $componentInput['brand'] ?? null,
            'specifications' => $componentInput['specifications'] ?? null,
            'type' => $componentInput['type'] ?? null,
            'unit_of_measure' => $componentInput['unit_of_measure'],
            'reorder_level' => 5,
            'tracking_type' => 'asset',
            'estimated_useful_life' => $componentInput['estimated_useful_life'] ?? null,
            'image_path' => $imagePath,
        ]);
        $item->setRelation('category', $category);

        return $item;
    }

    private function nextPropertySequence(bool $hasPropertyNumber, string $year): int
    {
        if (!$hasPropertyNumber) return 1;

        $lastProperty = SerializedAsset::whereNotNull('property_number')
            ->whereYear('created_at', $year)
            ->orderBy('id', 'desc')
            ->lockForUpdate()
            ->first();

        if ($lastProperty && $lastProperty->property_number) {
            $parts = explode('-', $lastProperty->property_number);
            return intval(end($parts)) + 1;
        }
        return 1;
    }
}