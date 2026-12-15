<?php

namespace App\Services;

use App\Models\AssetTransfer;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Carbon;

class ReturnEquipmentPdf
{
    public function generate(AssetTransfer $transfer)
    {
        $transfer->loadMissing([
            'serializedAsset.item.category',
            'transferredFrom',
            'transferredTo',
        ]);

        $asset = $transfer->serializedAsset;
        $item = $asset?->item;
        $fromUser = $transfer->transferredFrom;
        $toUser = $transfer->transferredTo;

        $handedOverBy = $fromUser?->name ?? 'N/A';
        $takenOverBy = $toUser?->name ?? 'N/A';

        $brand = $item?->brand ?? 'N/A';
        $model = $asset?->model ?? 'N/A';
        $serialNumber = $asset?->serial_number ?? 'N/A';

        $otherParts = array_filter([
            $asset?->property_number ? "PN: {$asset->property_number}" : null,
            $asset?->ppe_number ? "PPE: {$asset->ppe_number}" : null,
        ]);
        $other = !empty($otherParts) ? implode('   ', $otherParts) : 'N/A';

        $docNo = $transfer->document_number ?: "PTR-{$transfer->id}";
        $notesBlocks = array_filter([
            $transfer->description ? trim($transfer->description) : null,
            $transfer->reason ? "Reason: " . trim($transfer->reason) : null,
            $transfer->remarks ? "Remarks: " . trim($transfer->remarks) : null,
            "PO/PTR No.: {$docNo}",
        ]);
        $notesText = implode("\n", $notesBlocks);

        $division = filled($toUser?->division) ? trim($toUser->division) : '—';
        $unitCluster = filled($toUser?->unit) ? trim($toUser->unit) : '—';

        $dateDisplay = '—';
        if (!empty($transfer->transfer_date)) {
            $dateDisplay = Carbon::parse($transfer->transfer_date)->format('m/d/Y');
        }

        $ictuName = $fromUser?->name ?? '';
        $ictuDesignation = $fromUser?->designation ?? 'ICTU Personnel';

        $clientName = $toUser?->name ?? '';
        $clientDesignation = $toUser?->designation ?? 'Client / Accountable Officer';

        $html = view('pdfs.return-of-equipment', [
            'transfer' => $transfer,
            'handedOverBy' => $handedOverBy,
            'takenOverBy' => $takenOverBy,
            'brand' => $brand,
            'model' => $model,
            'serialNumber' => $serialNumber,
            'other' => $other,
            'notesText' => $notesText,
            'division' => $division,
            'unitCluster' => $unitCluster,
            'dateDisplay' => $dateDisplay,
            'ictuName' => $ictuName,
            'ictuDesignation' => $ictuDesignation,
            'clientName' => $clientName,
            'clientDesignation' => $clientDesignation,
        ])->render();

        return Pdf::loadHTML($html)->setPaper('a4', 'portrait');
    }
}