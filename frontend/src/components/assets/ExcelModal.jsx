import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export default function ExcelModal({ open, receipt, loading, onCancel, onDownload }) {
  const [entityName, setEntityName] = useState('');
  const [fundSource, setFundSource] = useState('');

  useEffect(() => {
    if (open && receipt) {
      setEntityName(receipt.entity_name || '');
      setFundSource(receipt.fund_source || '');
    }
  }, [open, receipt]);

  const submit = (event) => {
    event.preventDefault();
    onDownload({ entity_name: entityName.trim(), fund_source: fundSource.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && !loading && onCancel()}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>Download {receipt?.receipt_type || 'ICS/PAR'}</DialogTitle>
            <DialogDescription>
              Enter the entity name and fund source to include in this receipt workbook.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="excel-entity-name">Entity Name</Label>
            <Input id="excel-entity-name" value={entityName} onChange={(e) => setEntityName(e.target.value)} maxLength={255} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="excel-fund-source">Fund Cluster / Fund Source</Label>
            <Input id="excel-fund-source" value={fundSource} onChange={(e) => setFundSource(e.target.value)} maxLength={255} required />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel} disabled={loading}>Cancel</Button>
            <Button type="submit" disabled={loading || !entityName.trim() || !fundSource.trim()}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Download
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
