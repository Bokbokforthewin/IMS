import React, { useState } from 'react';
import {
  ShoppingCart,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Paperclip,
  User,
  UserCheck,
  ShieldCheck,
  Calendar as CalendarIcon,
  MessageSquare,
  Info,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card';

function getCost(item) {
  const rawCost = item.unit_cost ?? item.item?.unit_cost ?? 0;
  return Number(String(rawCost).replace(/[^0-9.]/g, '')) || 0;
}

export default function CartReview({
  cart = [],
  deliveryDetails,
  handleApiCall,
  onBack,
  onSuccess,
}) {
  const [submitting, setSubmitting] = useState(false);

  // Use updated cart with secondary receivers if available
  const activeCart = deliveryDetails?.updatedCart || cart;

  const total = activeCart.reduce((sum, c) => sum + getCost(c), 0);
  const parItems = activeCart.filter((c) => getCost(c) >= 50000);
  const icsItems = activeCart.filter((c) => getCost(c) < 50000);

  const findAttached = (key) => activeCart.find((c) => String(c.key) === String(key));

  const handleConfirm = () => {
    setSubmitting(true);

    // Primary Receiver ID resolution across potential key formats
    const primaryReceiverId =
      deliveryDetails?.received_mr_by_id ||
      deliveryDetails?.receivedMrById ||
      deliveryDetails?.primaryReceiverUser?.id ||
      deliveryDetails?.recipientUser?.id ||
      deliveryDetails?.user_id ||
      deliveryDetails?.userId ||
      null;

    // Issuer ID resolution across potential key formats
    const issuerId =
      deliveryDetails?.issued_by_id ||
      deliveryDetails?.issuedById ||
      deliveryDetails?.issuerUser?.id ||
      null;

    // Fallback secondary receiver ID
    const defaultSecondaryUserId =
      deliveryDetails?.user_id ||
      deliveryDetails?.userId ||
      primaryReceiverId;

    const payload = {
      cart: activeCart.map((c, index) => {
        const itemKey = c.key !== undefined && c.key !== null ? String(c.key) : String(index);
        const assetId = c.serialized_asset_id || c.id;
        const attachKey = c.attachToKey || c.attach_to_key ? String(c.attachToKey || c.attach_to_key) : null;
        const secondaryUserId = c.user_id || c.userId || c.secondary_user_id || defaultSecondaryUserId;

        return {
          key: itemKey,
          serialized_asset_id: Number(assetId),
          attach_to_key: attachKey,
          user_id: secondaryUserId ? Number(secondaryUserId) : null,
        };
      }),
      received_mr_by_id: primaryReceiverId ? Number(primaryReceiverId) : null,
      issued_by_id: issuerId ? Number(issuerId) : null,
      user_id: defaultSecondaryUserId ? Number(defaultSecondaryUserId) : null,
      date_issued: deliveryDetails?.dateIssued || new Date().toISOString().split('T')[0],
      remarks: deliveryDetails?.remarks || null,
    };

    const callResult = handleApiCall(
      '/accountability/issue-asset',
      payload,
      (response) => {
        if (onSuccess) {
          onSuccess(response?.receipts || []);
        }
      },
      'POST'
    );

    if (callResult && typeof callResult.finally === 'function') {
      callResult.finally(() => setSubmitting(false));
    } else {
      setSubmitting(false);
    }
  };

  const renderGroup = (items, label, isPar) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] px-2 py-0.5 rounded font-semibold uppercase tracking-wider border ${
              isPar
                ? 'bg-info-soft text-info-text border-info-border'
                : 'bg-secondary text-secondary-foreground border-border'
            }`}
          >
            {label}
          </span>
          <span className="text-xs text-muted-foreground">
            {items.length} item(s) — printed on receipt
          </span>
        </div>
        {items.map((item, idx) => {
          const itemKey = item.key !== undefined && item.key !== null ? String(item.key) : String(idx);
          const attached = findAttached(item.attachToKey || item.attach_to_key);
          const secondaryReceiver =
            item.secondary_receiver_user?.name ||
            item.secondaryUser?.name ||
            deliveryDetails?.primaryReceiverUser?.name ||
            deliveryDetails?.recipientUser?.name ||
            'Assigned Recipient';

          return (
            <div
              key={itemKey}
              className="flex flex-col sm:flex-row sm:items-center justify-between rounded-lg border border-border p-3 text-xs gap-3 bg-card"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-foreground text-sm">
                    {item.name || item.item?.name || 'Serialized Asset'}
                  </span>
                  {item.property_number && (
                    <span className="text-xs text-muted-foreground font-mono">
                      ({item.property_number})
                    </span>
                  )}
                </div>

                {/* Secondary Receiver Assignment */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-0.5">
                  <span className="text-muted-foreground flex items-center gap-1 font-medium">
                    <UserCheck className="h-3.5 w-3.5 text-primary shrink-0" />
                    End User:
                    <strong className="text-foreground font-semibold">
                      {secondaryReceiver}
                    </strong>
                  </span>

                  {attached && (
                    <span className="text-muted-foreground flex items-center gap-1">
                      <Paperclip className="h-3 w-3 shrink-0" />
                      Attached to: {attached.name || attached.item?.name || 'Primary Asset'}
                    </span>
                  )}
                </div>
              </div>

              <div className="self-end sm:self-center text-right shrink-0">
                <span className="font-mono font-semibold text-foreground text-sm">
                  ₱{getCost(item).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-5">
      {/* Task Header Bar */}
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <ShoppingCart className="h-4 w-4 text-primary" />
        <h3 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
          Confirm Receiver Assignments & Review Issuance
        </h3>
      </div>

      {/* Primary Signatories & Issuance Summary */}
      <Card className="rounded-lg border border-border bg-card shadow-2xs">
        <CardHeader className="border-b border-border py-3 px-4 sm:px-6">
          <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
            Signatories & Overview
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {/* Primary Receiver */}
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-muted/30 border border-border">
            <User className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Issued To
              </p>
              <p className="font-semibold text-foreground text-sm">
                {deliveryDetails?.primaryReceiverUser?.name ||
                  deliveryDetails?.recipientUser?.name ||
                  'N/A'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Accountable official signing the PAR/ICS receipt.
              </p>
            </div>
          </div>

          {/* Issued By / Sender */}
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-muted/30 border border-border">
            <ShieldCheck className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                Issued By
              </p>
              <p className="font-semibold text-foreground text-sm">
                {deliveryDetails?.issuerUser?.name || 'N/A'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Property Officer issuing the items.
              </p>
            </div>
          </div>

          {/* Date Issued */}
          <div className="flex items-start gap-2.5">
            <CalendarIcon className="h-4 w-4 text-primary mt-0.5 shrink-0" />
            <div>
              <p className="text-[11px] text-muted-foreground">Date Issued</p>
              <p className="font-medium text-foreground">{deliveryDetails?.dateIssued || 'N/A'}</p>
            </div>
          </div>

          {/* Remarks */}
          {deliveryDetails?.remarks && (
            <div className="flex items-start gap-2.5">
              <MessageSquare className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] text-muted-foreground">Remarks / Purpose</p>
                <p className="font-medium text-foreground">{deliveryDetails.remarks}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Items & Document Categorization */}
      <Card className="rounded-lg border border-border bg-card shadow-2xs">
        <CardHeader className="border-b border-border py-3 px-4 sm:px-6">
          <CardTitle className="text-sm font-semibold text-foreground">
            Items & End User Allocation
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-5 space-y-5">
          {renderGroup(parItems, 'PAR', true)}
          {renderGroup(icsItems, 'ICS', false)}
        </CardContent>
      </Card>

      {/* Totals & Confirm Actions */}
      <Card className="rounded-lg border border-border bg-muted/30 shadow-2xs overflow-hidden">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Total Estimated Value
            </span>
            <span className="text-xl sm:text-2xl font-bold font-mono text-primary">
              ₱{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>

          {parItems.length > 0 && icsItems.length > 0 && (
            <div className="flex items-start gap-2.5 text-xs text-muted-foreground bg-card p-3 rounded-lg border border-border">
              <Info className="h-4 w-4 text-info shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-foreground mb-0.5">
                  Two separate receipts will be generated
                </p>
                One PAR covering the {parItems.length} item(s) ≥ ₱50,000, and one ICS covering the{' '}
                {icsItems.length} item(s) below ₱50,000.
              </div>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 bg-muted/40 px-4 sm:px-6 py-3 border-t border-border">
          <Button
            variant="outline"
            size="sm"
            onClick={onBack}
            disabled={submitting}
            className="w-full sm:w-auto gap-2 text-xs h-8"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Edit
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={submitting}
            size="sm"
            className="w-full sm:w-auto gap-2 text-xs h-8"
          >
            {submitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing Issuance...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Confirm & Generate Receipt
                {parItems.length > 0 && icsItems.length > 0 ? 's' : ''}
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}