export function money(n) {
  return `₱${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
}

export function getRowKey(row) {
  return `${row.type}-${row.id}`;
}

export function groupHistory(history) {
  if (!Array.isArray(history)) return [];

  const byReference = {};
  history.forEach((row) => {
    if (row.type === 'Asset' && row.reference_no) {
      byReference[row.reference_no] = row;
    }
  });

  const attachedChildKeys = new Set();
  const attachedByParentKey = {};

  history.forEach((row) => {
    if (row.type === 'Asset' && row.attached_to && byReference[row.attached_to]) {
      const parent = byReference[row.attached_to];
      const pKey = getRowKey(parent);
      attachedChildKeys.add(getRowKey(row));
      if (!attachedByParentKey[pKey]) attachedByParentKey[pKey] = [];
      attachedByParentKey[pKey].push(row);
    }
  });

  const standaloneRows = history.filter((row) => !attachedChildKeys.has(getRowKey(row)));

  const bucketMap = new Map();
  standaloneRows.forEach((row) => {
    const groupKey = `${row.type}-${row.item_id || row.item_code || row.item_name}`;
    if (!bucketMap.has(groupKey)) {
      bucketMap.set(groupKey, []);
    }
    bucketMap.get(groupKey).push(row);
  });

  const groups = [];
  bucketMap.forEach((rows) => {
    const primary = rows[0];
    const primaryKey = getRowKey(primary);
    const siblings = rows.slice(1);
    const attached = attachedByParentKey[primaryKey] || [];

    const totalQuantity = rows.reduce((sum, r) => sum + Number(r.quantity || 0), 0);
    const totalCost = rows.reduce(
      (sum, r) =>
        sum + Number(r.total_cost ?? Number(r.quantity || 0) * Number(r.unit_cost || 0)),
      0
    );

    groups.push({
      key: primaryKey,
      primary,
      children: [...siblings, ...attached],
      siblings,
      attached,
      allRows: [primary, ...siblings, ...attached],
      totalQuantity,
      totalCost,
    });
  });

  return groups;
}