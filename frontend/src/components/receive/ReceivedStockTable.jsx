import React, { useState, useEffect, useCallback, useMemo } from 'react';
import api from '@/api/client';
import EditReceivedItemModal from './EditReceivedItemModal.jsx';
import DeleteReceivedItemModal from './DeleteReceivedItemModal.jsx';
import { Button } from '@/components/ui/button';
import { RotateCcw, History } from 'lucide-react';
import { groupHistory } from './receive-list/stockHelpers';
import StockFilterBar from './receive-list/StockFilterBar';
import StockTable from './receive-list/StockTable';
import StockDetailsDialog from './receive-list/StockDetailsDialog';

export default function ReceivedStockTable({ refreshKey }) {
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState(undefined);

  // Modal States
  const [editingRow, setEditingRow] = useState(null);
  const [editMode, setEditMode] = useState('single');
  const [editTargetIds, setEditTargetIds] = useState([]);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const [deletingRow, setDeletingRow] = useState(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const [detailsRows, setDetailsRows] = useState([]);
  const [detailsTitle, setDetailsTitle] = useState('');
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await api.get('/v1/inventory/received-history?per_page=50');
      const payload = res.data;
      const dataList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
        ? payload.data
        : [];
      setHistory(dataList);
    } catch (err) {
      console.error('Failed to fetch received history:', err);
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory, refreshKey]);

  const toggleExpand = (key) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openSharedEdit = (e, group) => {
    e.stopPropagation();
    const matchingIds = group.allRows
      .filter((r) => r.type === group.primary.type)
      .map((r) => r.id);
    setEditingRow(group.primary);
    setEditMode('shared');
    setEditTargetIds(matchingIds);
    setIsEditOpen(true);
  };

  const openSingleEdit = (e, row) => {
    e.stopPropagation();
    setEditingRow(row);
    setEditMode('single');
    setEditTargetIds([row.id]);
    setIsEditOpen(true);
  };

  const openDelete = (e, row) => {
    e.stopPropagation();
    setDeletingRow(row);
    setIsDeleteOpen(true);
  };

  const openSharedDelete = (e, group) => {
    e.stopPropagation();
    setDeletingRow(group.primary);
    setIsDeleteOpen(true);
  };

  const openSingleDetails = (e, row, index) => {
    e.stopPropagation();
    setDetailsTitle(`${row.item_name} (#${index + 1})`);
    setDetailsRows([row]);
    setIsDetailsOpen(true);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('ALL');
    setDateRange(undefined);
  };

  const grouped = useMemo(() => groupHistory(history), [history]);

  const filteredGrouped = useMemo(() => {
    return grouped.filter((group) => {
      const { allRows, primary } = group;

      if (typeFilter !== 'ALL') {
        const matchesType = allRows.some((row) =>
          typeFilter === 'Asset' ? row.type === 'Asset' : row.type !== 'Asset'
        );
        if (!matchesType) return false;
      }

      if (dateRange?.from || dateRange?.to) {
        const rowDateStr = primary.received_at || primary.created_at;
        if (!rowDateStr) return false;
        const itemDate = new Date(rowDateStr);

        if (dateRange.from) {
          const start = new Date(dateRange.from);
          start.setHours(0, 0, 0, 0);
          if (itemDate < start) return false;
        }

        if (dateRange.to) {
          const end = new Date(dateRange.to);
          end.setHours(23, 59, 59, 999);
          if (itemDate > end) return false;
        }
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        return allRows.some((row) => {
          const formattedDate = row.received_at
            ? new Date(row.received_at).toLocaleDateString()
            : '';
          return (
            row.item_name?.toLowerCase().includes(query) ||
            row.item_code?.toLowerCase().includes(query) ||
            row.reference_no?.toLowerCase().includes(query) ||
            row.property_number?.toLowerCase().includes(query) ||
            row.serial_number?.toLowerCase().includes(query) ||
            row.model?.toLowerCase().includes(query) ||
            row.manufacturer_name?.toLowerCase().includes(query) ||
            formattedDate.toLowerCase().includes(query)
          );
        });
      }

      return true;
    });
  }, [grouped, typeFilter, dateRange, searchQuery]);

  const hasActiveFilters = Boolean(
    searchQuery || typeFilter !== 'ALL' || dateRange?.from || dateRange?.to
  );

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
            Received Stock & Asset Delivery Logs
          </h3>
        </div>
        {hasActiveFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={resetFilters}
            className="self-start sm:self-auto text-xs gap-1.5 h-7 px-2 text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </Button>
        )}
      </div>

      {/* Filter Toolbar */}
      <StockFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
      />

      {loadingHistory && (
        <div className="py-12 text-center text-xs text-muted-foreground">
          Loading received history logs...
        </div>
      )}

      {!loadingHistory && grouped.length === 0 && (
        <div className="py-12 text-center text-xs text-muted-foreground">
          No received stock or asset records found.
        </div>
      )}

      {!loadingHistory && grouped.length > 0 && filteredGrouped.length === 0 && (
        <div className="flex flex-col h-36 items-center justify-center text-center text-xs text-muted-foreground gap-3 border border-dashed border-border rounded-lg bg-muted/20">
          <span>No records match your selected filter criteria.</span>
          <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-8">
            Clear Filters
          </Button>
        </div>
      )}

      {!loadingHistory && filteredGrouped.length > 0 && (
        <StockTable
          groups={filteredGrouped}
          expandedKeys={expandedKeys}
          onToggleExpand={toggleExpand}
          onOpenSharedEdit={openSharedEdit}
          onOpenSharedDelete={openSharedDelete}
          onOpenSingleDetails={openSingleDetails}
          onOpenSingleEdit={openSingleEdit}
          onOpenDelete={openDelete}
        />
      )}

      <StockDetailsDialog
        isOpen={isDetailsOpen}
        onOpenChange={setIsDetailsOpen}
        title={detailsTitle}
        rows={detailsRows}
        onEditSingle={openSingleEdit}
        onDeleteSingle={openDelete}
      />

      <EditReceivedItemModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        row={editingRow}
        mode={editMode}
        targetIds={editTargetIds}
        onSaved={fetchHistory}
      />

      <DeleteReceivedItemModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        row={deletingRow}
        onDeleted={fetchHistory}
      />
    </div>
  );
}