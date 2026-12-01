import React from 'react';
import { Button } from '@/components/ui/button';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { getRowKey } from './historyHelpers';

export default function HistorySubRowsTable({
  rows,
  onViewDetails,
  onEditSingle,
  onDeleteSingle,
}) {
  return (
    <div className="border-t border-border/70 px-3 py-2.5 md:px-4 md:py-3 md:pl-11">
      {/* Mobile Sub-Row Cards (< md) */}
      <div className="space-y-2 md:hidden">
        {rows.map((subRow, idx) => {
          const propOrRef = subRow.property_number || subRow.reference_no || 'N/A';
          const serialNo = subRow.serial_number || 'N/A';

          return (
            <div
              key={getRowKey(subRow)}
              className="rounded-md border border-border bg-card p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                  Unit #{idx + 1}
                </span>

                <div className="inline-flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    onClick={(e) => onViewDetails(e, subRow, idx)}
                    title="View Details"
                  >
                    <Eye className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0"
                    onClick={(e) => onEditSingle(e, subRow)}
                    title="Edit Item"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                    onClick={(e) => onDeleteSingle(e, subRow)}
                    title="Delete Record"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded bg-muted/30 px-2 py-1.5 text-[11px]">
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                    Property / Ref No.
                  </span>
                  <span className="block font-mono text-foreground truncate">
                    {propOrRef}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                    Serial No.
                  </span>
                  <span className="block font-mono text-muted-foreground truncate">
                    {serialNo}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Sub-Rows Table (>= md) */}
      <div className="hidden md:block overflow-x-auto rounded-md border border-border bg-card">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/30 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="py-1.5 px-2.5">#</th>
              <th className="py-1.5 px-2.5">Property / Ref No.</th>
              <th className="py-1.5 px-2.5">Serial No.</th>
              <th className="py-1.5 px-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((subRow, idx) => (
              <tr
                key={getRowKey(subRow)}
                className="hover:bg-muted/30 transition-colors"
              >
                <td className="py-2 px-2.5 font-mono text-[11px] text-muted-foreground">
                  #{idx + 1}
                </td>
                <td className="py-2 px-2.5 font-mono text-[11px] text-foreground">
                  {subRow.property_number || subRow.reference_no || 'N/A'}
                </td>
                <td className="py-2 px-2.5 font-mono text-[11px] text-muted-foreground">
                  {subRow.serial_number || 'N/A'}
                </td>
                <td className="py-2 px-2.5 text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      onClick={(e) => onViewDetails(e, subRow, idx)}
                      title="View Details"
                    >
                      <Eye className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0"
                      onClick={(e) => onEditSingle(e, subRow)}
                      title="Edit Item"
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 w-6 p-0 text-destructive hover:text-destructive"
                      onClick={(e) => onDeleteSingle(e, subRow)}
                      title="Delete Record"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}