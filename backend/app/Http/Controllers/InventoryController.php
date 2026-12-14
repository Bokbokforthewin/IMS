<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Item;
use App\Models\StockBatch;
use App\Models\SerializedAsset;
use App\Models\Category;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Http\JsonResponse;

class InventoryController extends Controller
{
    /**
     * Helper method to generate the PPE number following the system pattern:
     * Format: YEAR-SUB_MAJOR-GL-SEQUENCE(4 digits)-NIR CHD
     */
    private function generatePpeNumber(Category $category, string $year): string
    {
        $subMajor = $category->sub_major_account_code ?? '05';
        $glCode = $category->gl_account_code ?? '03';

        $prefixPattern = sprintf('%s-%s-%s-', $year, $subMajor, $glCode);

        $last = SerializedAsset::where('ppe_number', 'LIKE', $prefixPattern . '%')->orderBy('id', 'desc')->first();
        $seq = 1;

        if ($last && $last->ppe_number) {
            $parts = explode('-', $last->ppe_number);
            if (isset($parts[3]) && is_numeric($parts[3])) {
                $seq = intval($parts[3]) + 1;
            }
        }

        do {
            $candidate = sprintf('%s%04d-NIR CHD', $prefixPattern, $seq);
            $seq++;
        } while (SerializedAsset::where('ppe_number', $candidate)->exists());

        return $candidate;
    }

    /**
     * Store inbound stock deliveries (Handles both Serialized Assets and Bulk/Consumables).
     */
    public function storeStock(Request $request)
    {
        $validated = $request->validate([
            'item_id' => 'required|exists:items,id',
            'unit_cost' => 'required|numeric|min:0',
            'arrival_date' => 'nullable|date',
            'quantity' => 'required|integer|min:1',
        ]);

        $item = Item::with('category')->findOrFail($validated['item_id']);
        $arrivalDate = $validated['arrival_date'] ?? date('Y-m-d');
        $year = date('Y', strtotime($arrivalDate));
        $month = date('m', strtotime($arrivalDate));
        $day = date('d', strtotime($arrivalDate));

        try {
            return DB::transaction(function () use ($request, $validated, $item, $year, $month, $day, $arrivalDate) {
                if ($item->isConsumable()) {
                    $lastBatch = StockBatch::whereYear('created_at', $year)
                        ->whereMonth('created_at', $month)
                        ->whereDay('created_at', $day)
                        ->orderBy('id', 'desc')->lockForUpdate()->first();

                    $nextSeq = 1;
                    if ($lastBatch && $lastBatch->iar_number) {
                        $parts = explode('-', $lastBatch->iar_number);
                        $nextSeq = intval(end($parts)) + 1;
                    }

                    $iarNumber = sprintf("IAR-%s-%s-%s-%03d", $year, $month, $day, $nextSeq);

                    $batch = StockBatch::create([
                        'item_id' => $validated['item_id'],
                        'iar_number' => $iarNumber,
                        'received_date' => $arrivalDate,
                        'quantity_on_hand' => $validated['quantity'],
                        'unit_cost' => $validated['unit_cost'],
                    ]);

                    return response()->json([
                        'message' => 'Stock batch successfully received',
                        'iar_number' => $iarNumber,
                        'batch' => $batch
                    ], 201);
                }

                // Asset branch — evaluate optional serial number tracking toggle
                $hasSerial = $request->boolean('has_serial_number', true);

                $assetData = $request->validate([
                    'has_property_number' => 'required|boolean',
                    'has_serial_number' => 'sometimes|boolean',
                    'serial_numbers' => $hasSerial
                        ? 'required|array|size:' . $validated['quantity']
                        : 'nullable|array',
                    'serial_numbers.*' => 'nullable|string|max:255|distinct|unique:serialized_assets,serial_number',
                    'model' => 'nullable|string|max:255',
                    'manufacturer_name' => 'nullable|string|max:255',
                    'country_of_origin' => 'nullable|string|max:255',
                    'estimated_useful_life' => 'nullable|string|max:255',
                ]);

                $nextSeq = 1;
                if ($assetData['has_property_number']) {
                    $lastProperty = SerializedAsset::whereNotNull('property_number')
                        ->whereYear('created_at', $year)
                        ->orderBy('id', 'desc')->lockForUpdate()->first();
                    if ($lastProperty && $lastProperty->property_number) {
                        $parts = explode('-', $lastProperty->property_number);
                        $nextSeq = intval(end($parts)) + 1;
                    }
                }

                $createdAssets = [];
                $quantity = (int) $validated['quantity'];
                $serialList = $assetData['serial_numbers'] ?? [];

                for ($i = 0; $i < $quantity; $i++) {
                    $propertyNumber = null;
                    if ($assetData['has_property_number']) {
                        $propertyNumber = sprintf("DOH NIR-%s-%04d", $year, $nextSeq);
                        $nextSeq++;
                    }

                    $serial = $hasSerial ? ($serialList[$i] ?? null) : null;
                    $ppeNumber = $this->generatePpeNumber($item->category, $year);

                    $createdAssets[] = SerializedAsset::create([
                        'item_id' => $validated['item_id'],
                        'serial_number' => $serial,
                        'property_number' => $propertyNumber,
                        'ppe_number' => $ppeNumber,
                        'model' => $assetData['model'] ?? null,
                        'manufacturer_name' => $assetData['manufacturer_name'] ?? null,
                        'country_of_origin' => $assetData['country_of_origin'] ?? null,
                        'unit_cost' => $validated['unit_cost'],
                        'status' => 'Available',
                        'quantity_on_hand' => 1,
                    ]);
                }

                if (!empty($assetData['estimated_useful_life'])) {
                    $item->update(['estimated_useful_life' => $assetData['estimated_useful_life']]);
                }

                return response()->json([
                    'message' => count($createdAssets) . ' asset unit(s) successfully recorded.',
                    'assets' => $createdAssets,
                ], 201);
            });
        } catch (\Exception $e) {
            Log::error('Failed to save inbound stock: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to save stock: ' . $e->getMessage()], 500);
        }
    }

    public function storeBundleStock(Request $request)
    {
        $validated = $request->validate([
            'sets' => 'required|integer|min:1',
            'arrival_date' => 'nullable|date',
            'main' => 'required|array',
            'main.item_id' => 'required|exists:items,id',
            'main.unit_cost' => 'required|numeric|min:0',
            'main.has_property_number' => 'required|boolean',
            'main.has_serial_number' => 'sometimes|boolean',
            'main.model' => 'nullable|string|max:255',
            'main.manufacturer_name' => 'nullable|string|max:255',
            'main.country_of_origin' => 'nullable|string|max:255',
            'main.estimated_useful_life' => 'nullable|string|max:255',
            'peripherals' => 'nullable|array',
            'peripherals.*.item_id' => 'required|exists:items,id',
            'peripherals.*.unit_cost' => 'required|numeric|min:0',
            'peripherals.*.has_property_number' => 'required|boolean',
            'peripherals.*.has_serial_number' => 'sometimes|boolean',
            'peripherals.*.model' => 'nullable|string|max:255',
            'peripherals.*.manufacturer_name' => 'nullable|string|max:255',
            'peripherals.*.country_of_origin' => 'nullable|string|max:255',
            'peripherals.*.estimated_useful_life' => 'nullable|string|max:255',
        ]);

        $sets = $validated['sets'];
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

        $arrivalDate = $validated['arrival_date'] ?? date('Y-m-d');
        $year = date('Y', strtotime($arrivalDate));

        try {
            return DB::transaction(function () use ($validated, $serialRules, $sets, $year, $mainHasSerial) {
                $mainInput = $validated['main'];
                $mainItem = Item::with('category')->findOrFail($mainInput['item_id']);

                $nextSeq = 1;
                if ($mainInput['has_property_number']) {
                    $lastProperty = SerializedAsset::whereNotNull('property_number')
                        ->whereYear('created_at', $year)
                        ->orderBy('id', 'desc')->lockForUpdate()->first();
                    if ($lastProperty && $lastProperty->property_number) {
                        $parts = explode('-', $lastProperty->property_number);
                        $nextSeq = intval(end($parts)) + 1;
                    }
                }

                $createdMain = [];
                for ($i = 0; $i < $sets; $i++) {
                    $propertyNumber = null;
                    if ($mainInput['has_property_number']) {
                        $propertyNumber = sprintf("DOH NIR-%s-%04d", $year, $nextSeq);
                        $nextSeq++;
                    }

                    $serial = $mainHasSerial ? ($serialRules['main']['serial_numbers'][$i] ?? null) : null;
                    $ppeNumber = $this->generatePpeNumber($mainItem->category, $year);

                    $createdMain[] = SerializedAsset::create([
                        'item_id' => $mainInput['item_id'],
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
                    $peripheralItem = Item::with('category')->findOrFail($peripheralInput['item_id']);
                    $pHasSerial = $peripheralInput['has_serial_number'] ?? true;
                    $peripheralSerials = $serialRules['peripherals'][$pIndex]['serial_numbers'] ?? [];

                    $pNextSeq = 1;
                    if ($peripheralInput['has_property_number']) {
                        $lastProperty = SerializedAsset::whereNotNull('property_number')
                            ->whereYear('created_at', $year)
                            ->orderBy('id', 'desc')->lockForUpdate()->first();
                        if ($lastProperty && $lastProperty->property_number) {
                            $parts = explode('-', $lastProperty->property_number);
                            $pNextSeq = intval(end($parts)) + 1;
                        }
                    }

                    for ($i = 0; $i < $sets; $i++) {
                        $propertyNumber = null;
                        if ($peripheralInput['has_property_number']) {
                            $propertyNumber = sprintf("DOH NIR-%s-%04d", $year, $pNextSeq);
                            $pNextSeq++;
                        }

                        $pSerial = $pHasSerial ? ($peripheralSerials[$i] ?? null) : null;
                        $ppeNumber = $this->generatePpeNumber($peripheralItem->category, $year);

                        $createdPeripherals[] = SerializedAsset::create([
                            'item_id' => $peripheralInput['item_id'],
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
            Log::error('Failed to save bundle stock: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to save bundle stock: ' . $e->getMessage()], 500);
        }
    }

    /**
     * Fetch all stock batches that still have available inventory.
     */
    public function indexStockBatches()
    {
        try {
            $batches = StockBatch::where('quantity_on_hand', '>', 0)
                ->with('item')
                ->orderBy('received_date', 'asc')
                ->get();

            return response()->json($batches, 200);
        } catch (\Exception $e) {
            Log::error('Failed to fetch stock batches: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to retrieve stock batches.'], 500);
        }
    }

    public function receivedHistory(Request $request)
    {
        // Inside InventoryController::receivedHistory(Request $request)
        $request->validate([
            'type' => 'nullable|in:Consumable,Asset',
            'item_id' => 'nullable|exists:items,id',
            'date_from' => 'nullable|date',
            'date_to' => 'nullable|date',
            'per_page' => 'nullable',
            'all' => 'nullable|boolean',
        ]);

        $rawPerPage = $request->input('per_page');
        $fetchAll = $request->boolean('all') || $rawPerPage === 'all';
        $perPage = $fetchAll ? null : max(1, min(5000, (int) ($rawPerPage ?? 50)));

        try {
            $type = $request->input('type');
            $itemId = $request->input('item_id');
            $dateFrom = $request->input('date_from');
            $dateTo = $request->input('date_to');
            $perPage = (int) $request->input('per_page', 20);

            // --- Consumables (stock batches) ---
            $batchesQuery = StockBatch::with('item.category');

            if ($itemId) {
                $batchesQuery->where('item_id', $itemId);
            }
            if ($dateFrom) {
                $batchesQuery->whereDate('created_at', '>=', $dateFrom);
            }
            if ($dateTo) {
                $batchesQuery->whereDate('created_at', '<=', $dateTo);
            }

            $batches = (!$type || $type === 'Consumable')
                ? $batchesQuery->get()->map(function ($b) {
                    $item = $b->item;
                    return [
                        'type' => 'Consumable',
                        'id' => $b->id,
                        'item_id' => $b->item_id,
                        'category_id' => $item?->category_id,
                        'category_name' => $item?->category?->name,
                        'item_name' => $item?->name ?? 'N/A',
                        'item_code' => $item?->item_code ?? 'N/A',
                        'brand' => $item?->brand,
                        'specifications' => $item?->specifications,
                        'reorder_level' => $item?->reorder_level,
                        'item_image_url' => $item?->image_url,
                        'unit_of_measure' => $item?->unit_of_measure ?? null,
                        'reference_no' => $b->iar_number,
                        'quantity' => $b->quantity_on_hand,
                        'unit_cost' => (float) $b->unit_cost,
                        'total_cost' => round((float) $b->quantity_on_hand * (float) $b->unit_cost, 2),
                        'received_at' => $b->received_date ?? $b->created_at,
                    ];
                })
                : collect();

            // --- Serialized Assets ---
            $assetsQuery = SerializedAsset::with('item.category');
            if ($itemId) {
                $assetsQuery->where('item_id', $itemId);
            }
            if ($dateFrom) {
                $assetsQuery->whereDate('created_at', '>=', $dateFrom);
            }
            if ($dateTo) {
                $assetsQuery->whereDate('created_at', '<=', $dateTo);
            }

            $assets = (!$type || $type === 'Asset')
                ? $assetsQuery->get()->map(function ($a) {
                    $item = $a->item;
                    return [
                        'type' => 'Asset',
                        'id' => $a->id,
                        'item_id' => $a->item_id,
                        'category_id' => $item?->category_id,
                        'category_name' => $item?->category?->name,
                        'item_name' => $item?->name ?? 'N/A',
                        'item_code' => $item?->item_code ?? 'N/A',
                        'brand' => $item?->brand,
                        'specifications' => $item?->specifications,
                        'item_image_url' => $item?->image_url,
                        'unit_of_measure' => $item?->unit_of_measure ?? null,
                        'reference_no' => $a->property_number,
                        'property_number' => $a->property_number,
                        'ppe_number' => $a->ppe_number,
                        'attached_to' => $a->attached_to,
                        'serial_number' => $a->serial_number,
                        'model' => $a->model,
                        'manufacturer_name' => $a->manufacturer_name,
                        'country_of_origin' => $a->country_of_origin,
                        'estimated_useful_life' => $item?->estimated_useful_life ?? null,
                        'assign_property_number' => (bool) $a->property_number,
                        'track_serial_numbers' => (bool) $a->serial_number,
                        'quantity' => 1,
                        'unit_cost' => (float) $a->unit_cost,
                        'total_cost' => (float) $a->unit_cost,
                        'received_at' => $a->created_at,
                    ];
                })
                : collect();

            // --- Merge, sort, paginate manually ---
            $merged = $batches->concat($assets)
                ->sortByDesc(function ($row) {
                    $ts = $row['received_at'] ? \Illuminate\Support\Carbon::parse($row['received_at'])->timestamp : 0;
                    return [$ts, (int) ($row['id'] ?? 0)];
                })
                ->values();

            $total = $merged->count();

            if ($fetchAll || $perPage === null) {
                $items = $merged;
                $page = 1;
                $lastPage = 1;
                $effectivePerPage = $total ?: 1;
            } else {
                $page = max(1, (int) $request->input('page', 1));
                $items = $merged->slice(($page - 1) * $perPage, $perPage)->values();
                $lastPage = (int) ceil($total / $perPage) ?: 1;
                $effectivePerPage = $perPage;
            }

            return response()->json([
                'data' => $items,
                'meta' => [
                    'current_page' => $page,
                    'per_page' => $effectivePerPage,
                    'total' => $total,
                    'last_page' => $lastPage,
                ],
            ], 200);
        } catch (\Exception $e) {
            Log::error('Failed to fetch received stock history: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to retrieve received stock history.'], 500);
        }
    }

    /**
     * Update an existing consumable stock batch and its catalog item details.
     */
    public function updateStockBatch(Request $request, StockBatch $stockBatch)
    {
        $validated = $request->validate([
            'iar_number' => 'nullable|string|max:255',
            'received_date' => 'nullable|date',
            'arrival_date' => 'nullable|date',
            'quantity_on_hand' => 'nullable|integer|min:0',
            'quantity' => 'nullable|integer|min:0',
            'unit_cost' => 'required|numeric|min:0',
            'category_id' => 'nullable|exists:categories,id',
            'brand' => 'nullable|string|max:255',
            'specifications' => 'nullable|string|max:255',
            'unit_of_measure' => 'nullable|string|max:50',
            'reorder_level' => 'nullable|integer|min:0',
            'remove_photo' => 'nullable|boolean',
            'photo' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:5120',
        ]);

        try {
            return DB::transaction(function () use ($request, $validated, $stockBatch) {
                $receivedDate = $validated['received_date']
                    ?? $validated['arrival_date']
                    ?? ($stockBatch->received_date ? $stockBatch->received_date->format('Y-m-d') : date('Y-m-d'));

                $quantityOnHand = $validated['quantity_on_hand']
                    ?? $validated['quantity']
                    ?? $stockBatch->quantity_on_hand;

                $batchUpdates = [
                    'received_date' => $receivedDate,
                    'quantity_on_hand' => $quantityOnHand,
                    'unit_cost' => $validated['unit_cost'],
                ];
                if (!empty($validated['iar_number'])) {
                    $batchUpdates['iar_number'] = $validated['iar_number'];
                }

                $stockBatch->update($batchUpdates);

                $item = $stockBatch->item;
                if ($item) {
                    $itemUpdates = array_filter([
                        'category_id' => $validated['category_id'] ?? null,
                        'brand' => array_key_exists('brand', $validated) ? $validated['brand'] : null,
                        'specifications' => array_key_exists('specifications', $validated) ? $validated['specifications'] : null,
                        'unit_of_measure' => $validated['unit_of_measure'] ?? null,
                        'reorder_level' => $validated['reorder_level'] ?? null,
                    ], fn ($v) => !is_null($v));

                    if ($request->boolean('remove_photo')) {
                        if ($item->image_path && \Illuminate\Support\Facades\Storage::disk('public')->exists($item->image_path)) {
                            \Illuminate\Support\Facades\Storage::disk('public')->delete($item->image_path);
                        }
                        $itemUpdates['image_path'] = null;
                    }

                    if ($request->hasFile('photo')) {
                        if ($item->image_path && \Illuminate\Support\Facades\Storage::disk('public')->exists($item->image_path)) {
                            \Illuminate\Support\Facades\Storage::disk('public')->delete($item->image_path);
                        }
                        $itemUpdates['image_path'] = $request->file('photo')->store('items', 'public');
                    }

                    if (!empty($itemUpdates)) {
                        $item->update($itemUpdates);
                    }
                }

                return response()->json([
                    'message' => 'Stock batch updated successfully.',
                    'batch' => $stockBatch->fresh('item.category'),
                ], 200);
            });
        } catch (\Exception $e) {
            Log::error('Failed to update stock batch: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to update stock batch.'], 500);
        }
    }

    /**
     * Delete a stock batch — only allowed if it has never been drawn from.
     */
    public function deleteStockBatch(StockBatch $stockBatch)
    {
        try {
            if ($stockBatch->issuanceBatches()->exists()) {
                return response()->json([
                    'error' => 'Cannot delete this batch — it has already been issued against. Deleting it would break issuance history.'
                ], 422);
            }

            $stockBatch->delete();

            return response()->json(['message' => 'Stock batch deleted successfully.'], 200);
        } catch (\Exception $e) {
            Log::error('Failed to delete stock batch: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to delete stock batch.'], 500);
        }
    }

    /**
     * Update an existing serialized asset and its catalog item details.
     * - When edit_mode === 'shared', shared catalog fields (and unit_cost) are applied across target_ids.
     * - Property number is auto-generated if assign_property_number is enabled and none exists yet.
     */
    public function updateSerializedAsset(Request $request, SerializedAsset $serializedAsset)
    {
        $validated = $request->validate([
            'serial_number' => 'nullable|string|max:255|unique:serialized_assets,serial_number,' . $serializedAsset->id,
            'model' => 'nullable|string|max:255',
            'manufacturer_name' => 'nullable|string|max:255',
            'country_of_origin' => 'nullable|string|max:255',
            'unit_cost' => 'required|numeric|min:0',
            'received_date' => 'nullable|date',
            'arrival_date' => 'nullable|date',
            'category_id' => 'nullable|exists:categories,id',
            'brand' => 'nullable|string|max:255',
            'specifications' => 'nullable|string|max:255',
            'unit_of_measure' => 'nullable|string|max:50',
            'assign_property_number' => 'nullable',
            'track_serial_numbers' => 'nullable',
            'remove_photo' => 'nullable|boolean',
            'photo' => 'nullable|image|mimes:jpeg,png,jpg,webp|max:5120',
            'edit_mode' => 'nullable|in:single,shared',
            'target_ids' => 'nullable|array',
            'target_ids.*' => 'integer|exists:serialized_assets,id',
        ]);

        try {
            return DB::transaction(function () use ($request, $validated, $serializedAsset) {
                $isShared = ($validated['edit_mode'] ?? 'single') === 'shared';
                $targetIds = collect($validated['target_ids'] ?? [$serializedAsset->id])
                    ->map(fn ($id) => (int) $id)
                    ->unique()
                    ->values()
                    ->all();

                if (!in_array((int) $serializedAsset->id, $targetIds, true)) {
                    array_unshift($targetIds, (int) $serializedAsset->id);
                }

                $assets = SerializedAsset::with('item.category')
                    ->whereIn('id', $targetIds)
                    ->lockForUpdate()
                    ->get();

                if ($assets->isEmpty()) {
                    $assets = collect([
                        SerializedAsset::with('item.category')
                            ->whereKey($serializedAsset->id)
                            ->lockForUpdate()
                            ->firstOrFail(),
                    ]);
                }

                $primaryAsset = $assets->firstWhere('id', $serializedAsset->id) ?? $assets->first();
                $dateRef = $validated['received_date'] ?? $validated['arrival_date'] ?? now()->toDateString();
                $year = date('Y', strtotime($dateRef));

                if ($isShared) {
                    $sharedAssetUpdates = [
                        'unit_cost' => $validated['unit_cost'],
                    ];

                    if (array_key_exists('model', $validated)) {
                        $sharedAssetUpdates['model'] = $validated['model'];
                    }
                    if (array_key_exists('manufacturer_name', $validated)) {
                        $sharedAssetUpdates['manufacturer_name'] = $validated['manufacturer_name'];
                    }
                    if (array_key_exists('country_of_origin', $validated)) {
                        $sharedAssetUpdates['country_of_origin'] = $validated['country_of_origin'];
                    }

                    $assignProp = array_key_exists('assign_property_number', $validated)
                        ? filter_var($validated['assign_property_number'], FILTER_VALIDATE_BOOLEAN)
                        : null;

                    $trackSerial = array_key_exists('track_serial_numbers', $validated)
                        ? filter_var($validated['track_serial_numbers'], FILTER_VALIDATE_BOOLEAN)
                        : null;

                    foreach ($assets as $asset) {
                        $rowUpdates = $sharedAssetUpdates;

                        if ($assignProp === true && !$asset->property_number) {
                            $nextSeq = $this->nextPropertySequence(true, $year);
                            $rowUpdates['property_number'] = sprintf('DOH NIR-%s-%04d', $year, $nextSeq);
                        } elseif ($assignProp === false) {
                            $rowUpdates['property_number'] = null;
                        }

                        if ($trackSerial === false) {
                            $rowUpdates['serial_number'] = null;
                        }

                        $asset->update($rowUpdates);
                    }
                } else {
                    $assignProp = filter_var(
                        $validated['assign_property_number'] ?? (bool) $primaryAsset->property_number,
                        FILTER_VALIDATE_BOOLEAN
                    );
                    $trackSerial = filter_var(
                        $validated['track_serial_numbers'] ?? (bool) $primaryAsset->serial_number,
                        FILTER_VALIDATE_BOOLEAN
                    );

                    $propertyNumber = $primaryAsset->property_number;
                    if ($assignProp && !$propertyNumber) {
                        $nextSeq = $this->nextPropertySequence(true, $year);
                        $propertyNumber = sprintf('DOH NIR-%s-%04d', $year, $nextSeq);
                    } elseif (!$assignProp) {
                        $propertyNumber = null;
                    }

                    $primaryAsset->update([
                        'property_number' => $propertyNumber,
                        'serial_number' => $trackSerial
                            ? (array_key_exists('serial_number', $validated) ? $validated['serial_number'] : $primaryAsset->serial_number)
                            : null,
                        'model' => array_key_exists('model', $validated) ? $validated['model'] : $primaryAsset->model,
                        'manufacturer_name' => array_key_exists('manufacturer_name', $validated) ? $validated['manufacturer_name'] : $primaryAsset->manufacturer_name,
                        'country_of_origin' => array_key_exists('country_of_origin', $validated) ? $validated['country_of_origin'] : $primaryAsset->country_of_origin,
                        'unit_cost' => $validated['unit_cost'],
                    ]);
                }

                // Update shared catalog item(s) when in shared mode or on the primary asset's item
                $itemsToUpdate = $isShared
                    ? $assets->pluck('item')->filter()->unique('id')
                    : collect([$primaryAsset->item])->filter();

                $shouldRemovePhoto = $request->boolean('remove_photo');
                $hasNewPhoto = $request->hasFile('photo');
                $storedPhotoPath = null;

                if ($hasNewPhoto) {
                    $storedPhotoPath = $request->file('photo')->store('items', 'public');
                }

                foreach ($itemsToUpdate as $item) {
                    $itemUpdates = array_filter([
                        'category_id' => $validated['category_id'] ?? null,
                        'brand' => array_key_exists('brand', $validated) ? $validated['brand'] : null,
                        'specifications' => array_key_exists('specifications', $validated) ? $validated['specifications'] : null,
                        'unit_of_measure' => $validated['unit_of_measure'] ?? null,
                    ], fn ($v) => !is_null($v));

                    if ($shouldRemovePhoto || $hasNewPhoto) {
                        if ($item->image_path && \Illuminate\Support\Facades\Storage::disk('public')->exists($item->image_path)) {
                            \Illuminate\Support\Facades\Storage::disk('public')->delete($item->image_path);
                        }
                        $itemUpdates['image_path'] = $hasNewPhoto ? $storedPhotoPath : null;
                    }

                    if (!empty($itemUpdates)) {
                        $item->update($itemUpdates);
                    }
                }

                return response()->json([
                    'message' => 'Serialized asset updated successfully.',
                    'asset' => $primaryAsset->fresh('item.category'),
                ], 200);
            });
        } catch (\Exception $e) {
            Log::error('Failed to update serialized asset: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to update serialized asset.'], 500);
        }
    }

    /**
     * Delete a serialized asset — only allowed while it's still 'Available'
     */
    public function deleteSerializedAsset(SerializedAsset $serializedAsset)
    {
        try {
            if ($serializedAsset->status !== 'Available') {
                return response()->json([
                    'error' => "Cannot delete this asset — its current status is '{$serializedAsset->status}'. Only assets still marked 'Available' can be deleted."
                ], 422);
            }

            $serializedAsset->delete();

            return response()->json(['message' => 'Serialized asset deleted successfully.'], 200);
        } catch (\Exception $e) {
            Log::error('Failed to delete serialized asset: ' . $e->getMessage());
            return response()->json(['error' => 'Failed to delete serialized asset.'], 500);
        }
    }

    public function updateAssetStatus(Request $request, SerializedAsset $serializedAsset): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:Available,Assigned,Distributed,Under Repair,Condemned',
            'condition_remarks' => 'required_if:status,Under Repair,Condemned|nullable|string|max:1000',
        ]);
 
        return DB::transaction(function () use ($request, $serializedAsset, $validated) {
            $asset = SerializedAsset::whereKey($serializedAsset->id)->lockForUpdate()->first();
 
            $currentStatus = $asset->status;
            $newStatus = $validated['status'];
            $remarks = $validated['condition_remarks'] ?? null;
 
            if ($currentStatus === 'Condemned') {
                return response()->json([
                    'error' => 'This asset is condemned and its status cannot be modified.',
                ], 422);
            }
 
            if ($newStatus === $currentStatus) {
                return response()->json([
                    'error' => "Asset is already '{$currentStatus}'.",
                ], 422);
            }
 
            if ($newStatus === 'Under Repair') {
                $changes = [
                    'status' => 'Under Repair',
                    'pre_repair_status' => $currentStatus,
                    'condition_remarks' => $remarks,
                ];
                $message = 'Asset marked Under Repair.';
            } elseif ($currentStatus === 'Under Repair') {
                $allowedReturn = $asset->pre_repair_status ?? 'Available';
 
                if ($newStatus !== $allowedReturn && $newStatus !== 'Condemned') {
                    return response()->json([
                        'error' => "This asset was under repair from '{$allowedReturn}' and can only return to '{$allowedReturn}', or be marked Condemned.",
                    ], 422);
                }
 
                $changes = [
                    'status' => $newStatus,
                    'pre_repair_status' => null,
                    'condition_remarks' => $newStatus === 'Condemned' ? $remarks : null,
                ];
                $message = $newStatus === 'Condemned'
                    ? 'Asset marked Condemned.'
                    : "Asset status updated to '{$newStatus}'.";
            } elseif ($newStatus === 'Condemned') {
                $changes = [
                    'status' => 'Condemned',
                    'pre_repair_status' => null,
                    'condition_remarks' => $remarks,
                ];
                $message = 'Asset marked Condemned.';
            } else {
                return response()->json([
                    'error' => "Cannot change status from '{$currentStatus}' to '{$newStatus}' directly. Use Return/Transfer for assigned or distributed items.",
                ], 422);
            }
 
            $asset->update($changes);
 
            DB::table('asset_status_histories')->insert([
                'serialized_asset_id'       => $asset->id,
                'accountability_receipt_id' => null,
                'from_status'               => $currentStatus,
                'to_status'                 => $newStatus,
                'changed_by_id'             => $request->user()->id,
                'reason'                    => $remarks,
                'created_at'                => now(),
                'updated_at'                => now(),
            ]);
 
            return response()->json([
                'message' => $message,
                'asset'   => $asset->fresh(['item', 'currentHolder']),
            ], 200);
        });
    }

    private function nextPropertySequence(bool $hasPropertyNumber, string $year): int
    {
        if (!$hasPropertyNumber) {
            return 1;
        }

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