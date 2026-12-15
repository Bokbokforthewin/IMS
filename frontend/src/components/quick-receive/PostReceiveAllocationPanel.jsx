import React, { useState, useMemo } from 'react';
import {
  CheckCircle2,
  Send,
  UserCheck,
  X,
  ArrowLeft,
  PackagePlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import IssueConsumablesModal from '@/components/consumables/IssueConsumablesModal';
import DeliveryForm from '@/components/assets/DeliveryForm';
import CartReview from '@/components/assets/CartReview';
import api from '@/api/client';

function buildAssetCartFromReceipt(receipt) {
  if (!receipt) return [];

  const itemName = receipt.item?.name || 'Serialized Asset';
  const mainList = Array.isArray(receipt.main) ? receipt.main : [];
  const peripheralList = Array.isArray(receipt.peripherals) ? receipt.peripherals : [];
  const singleAssetList = Array.isArray(receipt.assets) ? receipt.assets : [];

  // Bundle response: map main units first, then attach peripherals by matching attached_to property_number
  if (mainList.length > 0) {
    const mainKeyByProp = new Map();
    const mappedMain = mainList.map((asset, idx) => {
      const key = String(asset.id ?? `main-${idx}`);
      if (asset.property_number) {
        mainKeyByProp.set(asset.property_number, key);
      }
      return {
        key,
        serialized_asset_id: asset.id,
        id: asset.id,
        name: itemName,
        property_number: asset.property_number || '',
        serial_number: asset.serial_number || '',
        unit_cost: asset.unit_cost ?? 0,
        attachToKey: null,
      };
    });

    const mappedPeripherals = peripheralList.map((asset, idx) => ({
      key: String(asset.id ?? `periph-${idx}`),
      serialized_asset_id: asset.id,
      id: asset.id,
      name: asset.item?.name || `Peripheral #${idx + 1}`,
      property_number: asset.property_number || '',
      serial_number: asset.serial_number || '',
      unit_cost: asset.unit_cost ?? 0,
      attachToKey: asset.attached_to ? (mainKeyByProp.get(asset.attached_to) || null) : null,
    }));

    return [...mappedMain, ...mappedPeripherals];
  }

  // Single quick-receive asset response
  return singleAssetList.map((asset, idx) => ({
    key: String(asset.id ?? `asset-${idx}`),
    serialized_asset_id: asset.id,
    id: asset.id,
    name: itemName,
    property_number: asset.property_number || '',
    serial_number: asset.serial_number || '',
    unit_cost: asset.unit_cost ?? 0,
    attachToKey: null,
  }));
}

export default function PostReceiveAllocationPanel({
  receipt,
  handleApiCall,
  onDismiss,
  onCompleted,
}) {
  const [consumableModalOpen, setConsumableModalOpen] = useState(false);
  const [assetStep, setAssetStep] = useState('idle'); // 'idle' | 'delivery' | 'review' | 'done'
  const [cart, setCart] = useState([]);
  const [deliveryDetails, setDeliveryDetails] = useState(null);
  const [generatedReceipts, setGeneratedReceipts] = useState([]);
  const [actionError, setActionError] = useState('');

  const isConsumableReceipt = Boolean(receipt?.batch);

  const consumableIssueItem = useMemo(() => {
    if (!receipt?.batch) return null;
    const batchQty = Number(receipt.batch.quantity_on_hand ?? receipt.batch.quantity ?? 0);
    return {
      ...(receipt.item || {}),
      id: receipt.item?.id ?? receipt.batch.item_id,
      total_stock: receipt.item?.total_stock ?? batchQty,
    };
  }, [receipt]);

  const initialAssetCart = useMemo(() => buildAssetCartFromReceipt(receipt), [receipt]);

  if (!receipt) return null;

  const handleOpenAssetAssign = () => {
    setActionError('');
    setCart(initialAssetCart);
    setDeliveryDetails(null);
    setGeneratedReceipts([]);
    setAssetStep('delivery');
  };

  const handleUpdateAttachment = (itemKey, attachToKey) => {
    setCart((prev) =>
      prev.map((item) => (item.key === itemKey ? { ...item, attachToKey } : item))
    );
  };

  const handleRemoveCartItem = (itemKey) => {
    setCart((prev) => {
      const next = prev
        .filter((item) => item.key !== itemKey)
        .map((item) => (item.attachToKey === itemKey ? { ...item, attachToKey: null } : item));
      if (next.length === 0) {
        setAssetStep('idle');
      }
      return next;
    });
  };

  // Wraps handleApiCall so both Promise-returning handlers and callback-only handlers work smoothly
  const runActionRequest = async (endpoint, payload, method = 'POST') => {
    setActionError('');

    if (typeof handleApiCall === 'function') {
      let capturedResult;
      const ret = await handleApiCall(
        endpoint,
        payload,
        (resData) => {
          capturedResult = resData;
        },
        method
      );
      return capturedResult ?? ret;
    }

    const res = method === 'PUT'
      ? await api.put(endpoint, payload)
      : await api.post(endpoint, payload);
    return res?.data;
  };

  const handleIssuanceSuccess = (receiptsList = []) => {
    setGeneratedReceipts(Array.isArray(receiptsList) ? receiptsList : []);
    setAssetStep('done');
    if (typeof onCompleted === 'function') {
      onCompleted();
    }
  };

  return (
    <div className="rounded-xl border border-primary/30 bg-accent/20 p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs sm:text-sm font-semibold text-foreground">
                {receipt.message || 'Stock Received Successfully'}
              </h4>
              <Badge variant="secondary" className="text-[10px]">
                {isConsumableReceipt
                  ? receipt.batch?.iar_number || 'Consumable Batch'
                  : `${initialAssetCart.length} Asset Unit(s)`}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Optional: issue or assign these received items right now without leaving this screen.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0"
          onClick={onDismiss}
          aria-label="Dismiss post-receive actions"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {actionError && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {actionError}
        </p>
      )}

      {assetStep === 'idle' && (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {isConsumableReceipt ? (
            <Button
              type="button"
              size="sm"
              className="gap-1.5 text-xs h-8"
              onClick={() => setConsumableModalOpen(true)}
            >
              <Send className="h-3.5 w-3.5" />
              Issue Consumable Now (RIS)
            </Button>
          ) : (
            initialAssetCart.length > 0 && (
              <Button
                type="button"
                size="sm"
                className="gap-1.5 text-xs h-8"
                onClick={handleOpenAssetAssign}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Assign & Issue Assets Now (PAR/ICS)
              </Button>
            )
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs h-8"
            onClick={onDismiss}
          >
            <PackagePlus className="h-3.5 w-3.5" />
            Receive Another Item
          </Button>
        </div>
      )}

      {assetStep === 'delivery' && (
        <div className="space-y-2 pt-2 border-t border-border/70">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">
              Step 1 of 2: Assign End Users & Signatories
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={() => setAssetStep('idle')}
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Cancel
            </Button>
          </div>

          <DeliveryForm
            cart={cart}
            initialDetails={deliveryDetails}
            onUpdateAttachment={handleUpdateAttachment}
            onRemove={handleRemoveCartItem}
            onBack={() => setAssetStep('idle')}
            onNext={(details) => {
              setDeliveryDetails(details);
              setAssetStep('review');
            }}
          />
        </div>
      )}

      {assetStep === 'review' && (
        <div className="space-y-2 pt-2 border-t border-border/70">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">
              Step 2 of 2: Review & Issue PAR/ICS
            </span>
          </div>

          <CartReview
            cart={cart}
            deliveryDetails={deliveryDetails}
            handleApiCall={runActionRequest}
            onBack={() => setAssetStep('delivery')}
            onSuccess={handleIssuanceSuccess}
          />
        </div>
      )}

      {assetStep === 'done' && (
        <div className="rounded-lg border border-border bg-card p-3.5 space-y-2 text-xs">
          <p className="font-semibold text-foreground">
            Assets assigned and issued successfully.
          </p>
          {generatedReceipts.length > 0 && (
            <p className="text-muted-foreground">
              Generated {generatedReceipts.length} receipt(s).
            </p>
          )}
          <div className="pt-1">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={onDismiss}
            >
              Done
            </Button>
          </div>
        </div>
      )}

      {consumableIssueItem && (
        <IssueConsumablesModal
          isOpen={consumableModalOpen}
          onClose={() => setConsumableModalOpen(false)}
          item={consumableIssueItem}
          handleApiCall={runActionRequest}
          onSuccess={() => {
            if (typeof onCompleted === 'function') {
              onCompleted();
            }
          }}
        />
      )}
    </div>
  );
}