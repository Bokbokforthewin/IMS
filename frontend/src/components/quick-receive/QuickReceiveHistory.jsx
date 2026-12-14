import React, { useState, useEffect, useCallback, useMemo } from 'react';
import api from '@/api/client';
import EditReceivedItemModal from '@/components/receive/EditReceivedItemModal.jsx';
import DeleteReceivedItemModal from '@/components/receive/DeleteReceivedItemModal.jsx';
import { Button } from '@/components/ui/button';
import { RotateCcw, History } from 'lucide-react';
import { groupHistory } from './quick-receive-list/historyHelpers';
import HistoryFilterBar from './quick-receive-list/HistoryFilterBar';
import HistoryTable from './quick-receive-list/HistoryTable';
import HistoryDetailsDialog from './quick-receive-list/HistoryDetailsDialog';

export default function QuickReceiveHistory({ refreshKey }) {
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [expandedKeys, setExpandedKeys] = useState(() => new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [dateRange, setDateRange] = useState(undefined);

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
      const res = await api.get('/v1/inventory/received-history?per_page=all');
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

  const toggleExpand = useCallback((key) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const openSharedEdit = useCallback((e, group) => {
    e.stopPropagation();
    const matchingIds = group.allRows
      .filter((r) => r.type === group.primary.type)
      .map((r) => r.id);
    setEditingRow(group.primary);
    setEditMode('shared');
    setEditTargetIds(matchingIds);
    setIsEditOpen(true);
  }, []);

  const openSingleEdit = useCallback((e, row) => {
    e.stopPropagation();
    setEditingRow(row);
    setEditMode('single');
    setEditTargetIds([row.id]);
    setIsEditOpen(true);
  }, []);

  const openDelete = useCallback((e, row) => {
    e.stopPropagation();
    setDeletingRow(row);
    setIsDeleteOpen(true);
  }, []);

  const openSingleDetails = useCallback((e, row, index) => {
    e.stopPropagation();
    setDetailsTitle(`${row.item_name} (#${index + 1})`);
    setDetailsRows([row]);
    setIsDetailsOpen(true);
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    setTypeFilter('ALL');
    setDateRange(undefined);
  }, []);

  const indexedGroups = useMemo(() => {
    return groupHistory(history).map((group) => {
      const { allRows, primary } = group;
      const rowDateStr = primary.received_at || primary.created_at;
      const parsedPrimaryTime = rowDateStr ? new Date(rowDateStr).getTime() : NaN;

      const searchableBlob = allRows
        .map((row) => {
          const formattedDate = row.received_at
            ? new Date(row.received_at).toLocaleDateString()
            : '';
          return [
            row.item_name,
            row.item_code,
            row.reference_no,
            row.property_number,
            row.serial_number,
            row.model,
            row.manufacturer_name,
            formattedDate,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        })
        .join(' ');

      return {
        ...group,
        _primaryTime: Number.isNaN(parsedPrimaryTime) ? null : parsedPrimaryTime,
        _searchableBlob: searchableBlob,
      };
    });
  }, [history]);

  const filteredGrouped = useMemo(() => {
    const startMs = dateRange?.from
      ? new Date(dateRange.from).setHours(0, 0, 0, 0)
      : null;
    const endMs = dateRange?.to
      ? new Date(dateRange.to).setHours(23, 59, 59, 999)
      : null;
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return indexedGroups.filter((group) => {
      if (typeFilter !== 'ALL') {
        const matchesType = group.allRows.some((row) =>
          typeFilter === 'Asset' ? row.type === 'Asset' : row.type !== 'Asset'
        );
        if (!matchesType) return false;
      }

      if (startMs !== null || endMs !== null) {
        if (group._primaryTime === null) return false;
        if (startMs !== null && group._primaryTime < startMs) return false;
        if (endMs !== null && group._primaryTime > endMs) return false;
      }

      if (normalizedQuery && !group._searchableBlob.includes(normalizedQuery)) {
        return false;
      }

      return true;
    });
  }, [indexedGroups, typeFilter, dateRange, searchQuery]);

  const hasActiveFilters = Boolean(
    searchQuery || typeFilter !== 'ALL' || dateRange?.from || dateRange?.to
  );

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
            Quick Receive Stock & Delivery Logs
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

      <HistoryFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
      />

      {loadingHistory && (
        <div className="py-12 text-center text-xs text-muted-foreground">
          Loading history logs...
        </div>
      )}

      {!loadingHistory && indexedGroups.length === 0 && (
        <div className="py-12 text-center text-xs text-muted-foreground">
          No received records found.
        </div>
      )}

      {!loadingHistory && indexedGroups.length > 0 && filteredGrouped.length === 0 && (
        <div className="flex flex-col h-36 items-center justify-center text-center text-xs text-muted-foreground gap-3 border border-dashed border-border rounded-lg bg-muted/20">
          <span>No records match your selected filter criteria.</span>
          <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-8">
            Clear Filters
          </Button>
        </div>
      )}

      {!loadingHistory && filteredGrouped.length > 0 && (
        <HistoryTable
          groups={filteredGrouped}
          expandedKeys={expandedKeys}
          onToggleExpand={toggleExpand}
          onOpenSharedEdit={openSharedEdit}
          onOpenSingleDetails={openSingleDetails}
          onOpenSingleEdit={openSingleEdit}
          onOpenDelete={openDelete}
        />
      )}

      <HistoryDetailsDialog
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