import React, { useState, useEffect } from 'react';
import api from '../../api/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';

const INITIAL_FORM = {
  name: '',
  email: '',
  unit: '',
  division: '',
  designation: '',
  is_head: false,
  password: '',
};

export default function AddUser({ open, onOpenChange, onUserAdded }) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (open) {
      setFormData(INITIAL_FORM);
      setError(null);
      setSuccessMsg('');
    }
  }, [open]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (checked) => {
    setFormData((prev) => ({ ...prev, is_head: Boolean(checked) }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg('');

    // Keep password blank when not supplied so roster entries can be populated directly
    const payload = {
      ...formData,
      password: formData.password || '',
    };

    try {
      const response = await api.post('/v1/users', payload);

      setSuccessMsg('User added successfully!');

      if (onUserAdded) {
        onUserAdded(response.data?.user || response.data);
      }

      setTimeout(() => {
        onOpenChange(false);
      }, 1200);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Failed to add user.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <UserPlus className="h-5 w-5 text-primary" />
            Add User
          </DialogTitle>
          <DialogDescription>
            Populate employee profile details, unit/division placement, and designation.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 p-3 rounded-md bg-green-500/10 text-green-600 dark:text-green-400 text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="add-name">Full Name</Label>
            <Input
              id="add-name"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="e.g. Cheryl E Frejoles"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-email">Email Address</Label>
            <Input
              id="add-email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="e.g. employee001@doh-nir.local"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="add-division">Division</Label>
              <Input
                id="add-division"
                name="division"
                value={formData.division}
                onChange={handleChange}
                placeholder="e.g. MSD"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="add-unit">Unit</Label>
              <Input
                id="add-unit"
                name="unit"
                value={formData.unit}
                onChange={handleChange}
                placeholder="e.g. Cashier"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="add-designation">Designation / Position</Label>
            <Input
              id="add-designation"
              name="designation"
              value={formData.designation}
              onChange={handleChange}
              placeholder="e.g. Administrative Officer"
            />
          </div>

          <div className="space-y-1.5 pt-1">
            <Label htmlFor="add-password">Password (Optional — Leave Blank)</Label>
            <Input
              id="add-password"
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Leave blank for roster population only"
            />
          </div>

          <div className="flex items-center space-x-2 pt-2">
            <Checkbox
              id="add-is_head"
              checked={formData.is_head}
              onCheckedChange={handleCheckboxChange}
            />
            <Label
              htmlFor="add-is_head"
              className="text-sm font-medium leading-none cursor-pointer"
            >
              Designate as Head of Division / Unit
            </Label>
          </div>

          <DialogFooter className="pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save User
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}