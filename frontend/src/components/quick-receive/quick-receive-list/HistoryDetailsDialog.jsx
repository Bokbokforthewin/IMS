import React, { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog';
import { Package, Pencil, Trash2 } from 'lucide-react';
import { money, getRowKey } from './historyHelpers';

function HistoryDetailsRowCard({ row, onEditSingle, onDeleteSingle, onCloseDialog }) {
  const rowImageUrl =
    row.item_image_url || row.image_url || row.item?.image_url || '';
  const isAsset = row.type === 'Asset';

  const metadataRows = useMemo(() => {
    const items = [
      {
        label: 'Property / Ref No.',
        value: row.property_number || row.reference_no || 'N/A',
        mono: true,
        emphasis: true,
      },
      row.serial_number
        ? { label: 'Serial Number', value: row.serial_number, mono: true }
        : null,
      row.model ? { label: 'Model', value: row.model } : null,
      row.manufacturer_name
        ? { label: 'Manufacturer', value: row.manufacturer_name }
        : null,
      row.country_of_origin
        ? { label: 'Country of Origin', value: row.country_of_origin }
        : null,
      {
        label: 'Quantity',
        value: `${row.quantity ?? 0} ${row.unit_of_measure || ''}`.trim(),
      },
      {
        label: 'Unit Cost',
        value: money(row.unit_cost),
      },
      {
        label: 'Total Cost',
        value: money(
          row.total_cost ?? Number(row.quantity || 0) * Number(row.unit_cost || 0)
        ),
        strong: true,
      },
      {
        label: 'Date Received',
        value: row.received_at
          ? new Date(row.received_at).toLocaleDateString()
          : 'N/A',
      },
    ];

    return items.filter(Boolean);
  }, [row]);

  const handleEditClick = (e) => {
    onCloseDialog(false);
    onEditSingle(e, row);
  };

  const handleDeleteClick = (e) => {
    onCloseDialog(false);
    onDeleteSingle(e, row);
  };

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3 sm:p-3.5 space-y-3">
      {/* Header Summary */}
      <div className="flex items-start sm:items-center gap-3">
        <div className="size-12 sm:size-14 rounded-md border border-border bg-card flex items-center justify-center overflow-hidden shrink-0">
          {rowImageUrl ? (
            <img
              src={rowImageUrl}
              alt={row.item_name || 'Item image'}
              className="size-full object-cover"
              loading="lazy"
            />
          ) : (
            <Package className="size-5 sm:size-6 text-muted-foreground/50" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {row.item_name && (
              <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
                {row.item_name}
              </p>
            )}
            <span
              className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase tracking-wider border shrink-0 ${
                isAsset
                  ? 'bg-info-soft text-info-text border-info-border'
                  : 'bg-success-soft text-success-text border-success-border'
              }`}
            >
              {row.type}
            </span>
          </div>

          <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
            Item Code:{' '}
            <span className="font-mono font-medium text-foreground">
              {row.item_code || 'N/A'}
            </span>
          </p>
        </div>
      </div>

      {/* Responsive Key-Value Grid */}
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs border-t border-border/60 pt-2.5">
        {metadataRows.map((entry) => (
          <div
            key={entry.label}
            className="flex items-baseline justify-between gap-2 py-0.5 border-b border-border/30 sm:border-none last:border-none"
          >
            <dt
              className={`text-muted-foreground shrink-0 ${
                entry.strong ? 'font-medium text-foreground' : ''
              }`}
            >
              {entry.label}
            </dt>
            <dd
              className={`text-right break-all sm:break-normal truncate ${
                entry.mono ? 'font-mono text-[11px]' : ''
              } ${
                entry.strong
                  ? 'font-semibold text-foreground'
                  : entry.emphasis
                  ? 'font-medium text-foreground'
                  : 'text-foreground'
              }`}
              title={String(entry.value)}
            >
              {entry.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border/50">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="w-full sm:flex-1 text-xs h-8 gap-1.5"
          onClick={handleEditClick}
        >
          <Pencil className="size-3.5" />
          Edit Individual Record
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          className="w-full sm:flex-1 text-xs h-8 gap-1.5"
          onClick={handleDeleteClick}
        >
          <Trash2 className="size-3.5" />
          Delete Record
        </Button>
      </div>
    </div>
  );
}

export default function HistoryDetailsDialog({
  isOpen,
  onOpenChange,
  title,
  rows = [],
  onEditSingle,
  onDeleteSingle,
}) {
  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent className="w-[calc(100vw-1.5rem)] sm:w-full max-w-2xl max-h-[88vh] sm:max-h-[85vh] p-4 sm:p-6 overflow-hidden flex flex-col">
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle className="text-sm sm:text-base font-semibold text-foreground pr-6">
            {title || 'Item Details'}
          </AlertDialogTitle>
        </AlertDialogHeader>

        <div className="space-y-3 overflow-y-auto pr-0.5 sm:pr-1 flex-1 py-1.5">
          {rows.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              No item details available.
            </div>
          ) : (
            rows.map((row) => (
              <HistoryDetailsRowCard
                key={getRowKey(row)}
                row={row}
                onEditSingle={onEditSingle}
                onDeleteSingle={onDeleteSingle}
                onCloseDialog={onOpenChange}
              />
            ))
          )}
        </div>

        <AlertDialogFooter className="pt-2.5 border-t border-border flex-row justify-end gap-2">
          <AlertDialogCancel className="mt-0 h-8 text-xs">Close</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}