import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Package,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { money } from './stockHelpers';
import StockSubRowsTable from './StockSubRowsTable';

function TypeBadge({ type }) {
  const isAsset = type === 'Asset';
  return (
    <span
      className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase tracking-wider border shrink-0 ${
        isAsset
          ? 'bg-info-soft text-info-text border-info-border'
          : 'bg-success-soft text-success-text border-success-border'
      }`}
    >
      {type}
    </span>
  );
}

export default function StockTable({
  groups,
  expandedKeys,
  onToggleExpand,
  onOpenSharedEdit,
  onOpenSharedDelete,
  onOpenSingleDetails,
  onOpenSingleEdit,
  onOpenDelete,
}) {
  return (
    <div className="space-y-3 md:space-y-0 md:overflow-x-auto md:rounded-lg md:border md:border-border">
      {/* Mobile Card List (< md) */}
      <div className="space-y-2.5 md:hidden">
        {groups.map((group) => {
          const { primary, allRows, totalQuantity, totalCost } = group;
          const isExpanded = expandedKeys.has(group.key);
          const hasSubRows = allRows.length > 1;
          const imageUrl =
            primary.item_image_url || primary.image_url || primary.item?.image_url;
          const dateLabel = primary.received_at
            ? new Date(primary.received_at).toLocaleDateString()
            : 'N/A';

          return (
            <div
              key={group.key}
              className="rounded-lg border border-border bg-card overflow-hidden"
            >
              <div
                onClick={() => onToggleExpand(group.key)}
                className={`p-3 cursor-pointer transition-colors space-y-2.5 ${
                  isExpanded ? 'bg-muted/40' : 'hover:bg-muted/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-muted/40">
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={primary.item_name}
                          className="size-full object-cover"
                        />
                      ) : (
                        <Package className="size-4 text-muted-foreground/60" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-foreground truncate">
                          {primary.item_name}
                        </span>
                        {hasSubRows && (
                          <Badge
                            variant="secondary"
                            className="h-4 px-1.5 text-[10px] font-medium gap-1"
                          >
                            <Layers className="size-2.5" />
                            {allRows.length} units
                          </Badge>
                        )}
                      </div>
                      <span className="block text-[11px] text-muted-foreground truncate">
                        {primary.item_code}
                      </span>
                    </div>
                  </div>

                  <TypeBadge type={primary.type} />
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/30 px-2.5 py-2 text-xs">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      Qty
                    </span>
                    <span className="font-medium text-foreground">
                      {totalQuantity} {primary.unit_of_measure || ''}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      Total Cost
                    </span>
                    <span className="font-semibold text-foreground">
                      {money(totalCost)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">
                      Received
                    </span>
                    <span className="text-muted-foreground">{dateLabel}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-border/60">
                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                    {isExpanded ? (
                      <ChevronDown className="size-3.5" />
                    ) : (
                      <ChevronRight className="size-3.5" />
                    )}
                    {isExpanded ? 'Hide units' : `View units (${allRows.length})`}
                  </span>

                  <div
                    className="inline-flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 px-2 text-[11px] gap-1"
                      onClick={(e) => onOpenSharedEdit(e, group)}
                      title={
                        hasSubRows
                          ? `Edit shared fields across ${allRows.length} items`
                          : 'Edit shared item details'
                      }
                    >
                      <Pencil className="size-3" />
                      Edit
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                      onClick={(e) => onOpenSharedDelete(e, group)}
                      title="Delete"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>

              {isExpanded && (
                <div className="bg-muted/20 [&>div]:pl-3 [&>div]:pr-3 [&>div]:py-2.5">
                  <StockSubRowsTable
                    rows={allRows}
                    onViewDetails={onOpenSingleDetails}
                    onEditSingle={onOpenSingleEdit}
                    onDeleteSingle={onOpenDelete}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop Table (>= md) */}
      <table className="hidden md:table w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            <th className="w-8 py-2.5 pl-3 pr-1"></th>
            <th className="py-2.5 px-3">Item</th>
            <th className="py-2.5 px-3">Type</th>
            <th className="py-2.5 px-3 text-right">Qty</th>
            <th className="py-2.5 px-3 text-right">Total Cost</th>
            <th className="py-2.5 px-3">Date Received</th>
            <th className="py-2.5 px-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {groups.map((group) => {
            const { primary, allRows, totalQuantity, totalCost } = group;
            const isExpanded = expandedKeys.has(group.key);
            const hasSubRows = allRows.length > 1;
            const imageUrl =
              primary.item_image_url || primary.image_url || primary.item?.image_url;

            return (
              <React.Fragment key={group.key}>
                <tr
                  onClick={() => onToggleExpand(group.key)}
                  className={`cursor-pointer transition-colors ${
                    isExpanded ? 'bg-muted/40' : 'hover:bg-muted/25'
                  }`}
                >
                  <td className="py-2.5 pl-3 pr-1 text-muted-foreground">
                    {isExpanded ? (
                      <ChevronDown className="size-4" />
                    ) : (
                      <ChevronRight className="size-4" />
                    )}
                  </td>

                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-muted/40">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={primary.item_name}
                            className="size-full object-cover"
                          />
                        ) : (
                          <Package className="size-4 text-muted-foreground/60" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-foreground truncate">
                            {primary.item_name}
                          </span>
                          {hasSubRows && (
                            <Badge
                              variant="secondary"
                              className="h-4 px-1.5 text-[10px] font-medium gap-1"
                            >
                              <Layers className="size-2.5" />
                              {allRows.length} units
                            </Badge>
                          )}
                        </div>
                        <span className="block text-[11px] text-muted-foreground">
                          {primary.item_code}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="py-2.5 px-3">
                    <TypeBadge type={primary.type} />
                  </td>

                  <td className="py-2.5 px-3 text-right font-medium text-foreground">
                    {totalQuantity} {primary.unit_of_measure || ''}
                  </td>

                  <td className="py-2.5 px-3 text-right font-semibold text-foreground">
                    {money(totalCost)}
                  </td>

                  <td className="py-2.5 px-3 text-muted-foreground">
                    {primary.received_at
                      ? new Date(primary.received_at).toLocaleDateString()
                      : 'N/A'}
                  </td>

                  <td
                    className="py-2.5 px-3 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-[11px] gap-1"
                        onClick={(e) => onOpenSharedEdit(e, group)}
                        title={
                          hasSubRows
                            ? `Edit shared fields across ${allRows.length} items`
                            : 'Edit shared item details'
                        }
                      >
                        <Pencil className="size-3" />
                        Edit
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                        onClick={(e) => onOpenSharedDelete(e, group)}
                        title="Delete"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>

                {isExpanded && (
                  <tr className="bg-muted/20">
                    <td colSpan={7} className="p-0">
                      <StockSubRowsTable
                        rows={allRows}
                        onViewDetails={onOpenSingleDetails}
                        onEditSingle={onOpenSingleEdit}
                        onDeleteSingle={onOpenDelete}
                      />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}