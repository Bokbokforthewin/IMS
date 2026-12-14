// src/components/quick-receive/quick-receive-sub-bundle/BundleReceiveForm.jsx
import React, { useState } from 'react';
import { Boxes, Plus, Save } from 'lucide-react';
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import ArrivalDatePicker from '../../receive/ArrivalDatePicker.jsx';
import BundleComponentCard from './BundleComponentCard.jsx';
import { appendAssetFields } from '../quick-receive-shared/formHelpers';
import api from '@/api/client';

function emptyComponent() {
  return {
    item_mode: 'new',
    item_id: '',
    category_id: '',
    name: '',
    brand: '',
    specifications: '',
    type: '',
    unit_of_measure: '',
    unit_cost: '',
    has_property_number: false,
    has_serial_number: true,
    model: '',
    manufacturer_name: '',
    country_of_origin: '',
    estimated_useful_life: '',
    serial_numbers: [],
    image: null,
  };
}

function appendComponent(formData, prefix, component, setsNum) {
  formData.append(`${prefix}[item_mode]`, component.item_mode);

  if (component.item_mode === 'existing') {
    if (component.item_id) formData.append(`${prefix}[item_id]`, component.item_id);
  } else {
    if (component.category_id) formData.append(`${prefix}[category_id]`, component.category_id);
    if (component.name) formData.append(`${prefix}[name]`, component.name);
    if (component.unit_of_measure) formData.append(`${prefix}[unit_of_measure]`, component.unit_of_measure);
    if (component.image instanceof File) formData.append(`${prefix}[image]`, component.image);
  }

  if (component.brand) formData.append(`${prefix}[brand]`, component.brand);
  if (component.specifications) formData.append(`${prefix}[specifications]`, component.specifications);
  if (component.type) formData.append(`${prefix}[type]`, component.type);
  if (component.estimated_useful_life) {
    formData.append(`${prefix}[estimated_useful_life]`, component.estimated_useful_life);
  }
  formData.append(`${prefix}[unit_cost]`, component.unit_cost);
  appendAssetFields(formData, prefix, component, setsNum);
}

export default function BundleReceiveForm({ categories = [], items = [], handleApiCall }) {
  const [sets, setSets] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [main, setMain] = useState(emptyComponent);
  const [peripherals, setPeripherals] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const setsNum = Number(sets) || 0;

  const isComponentValid = (c) => {
    const basicValid =
      (c.item_mode === 'existing' && c.item_id) ||
      (c.item_mode === 'new' && c.category_id && c.name && c.unit_of_measure);
    const serialValid = !c.has_serial_number || (c.serial_numbers || []).length === setsNum;
    return Boolean(basicValid && c.unit_cost && serialValid);
  };

  const isReady =
    setsNum > 0 &&
    isComponentValid(main) &&
    peripherals.every(isComponentValid) &&
    (peripherals.length === 0 || main.has_property_number);

  const resetBundle = () => {
    setSets('');
    setArrivalDate('');
    setMain(emptyComponent());
    setPeripherals([]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isReady) return;
    setSubmitting(true);

    const formData = new FormData();
    formData.append('sets', String(setsNum));
    if (arrivalDate) formData.append('arrival_date', arrivalDate);

    appendComponent(formData, 'main', main, setsNum);
    peripherals.forEach((p, idx) => appendComponent(formData, `peripherals[${idx}]`, p, setsNum));

    const endpoint = '/v1/quick-receive-bundle';

    if (typeof handleApiCall === 'function') {
      handleApiCall(endpoint, formData, resetBundle, 'POST').finally(() => setSubmitting(false));
    } else {
      api.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
        .then(resetBundle)
        .finally(() => setSubmitting(false));
    }
  };

  return (
    <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-5">
      <div className="flex items-center gap-2 border-b border-border pb-3">
        <Boxes className="h-4 w-4 text-primary" />
        <h3 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
          Bundled & Equipment Sets
        </h3>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <FieldGroup className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field>
              <FieldLabel htmlFor="bundle_sets" className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                Number of Bundles (Sets) <span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                id="bundle_sets"
                type="number"
                min="1"
                required
                placeholder="5"
                value={sets}
                onChange={(e) => setSets(e.target.value)}
                className="mt-1.5 w-full"
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="bundle_arrival_date" className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                Arrival Date <span className="text-destructive">*</span>
              </FieldLabel>
              <ArrivalDatePicker
                id="bundle_arrival_date"
                value={arrivalDate}
                onChange={setArrivalDate}
                required
              />
            </Field>
          </div>

          <BundleComponentCard
            title="Main Unit"
            label="Main Component"
            items={items}
            categories={categories}
            value={main}
            onChange={setMain}
            sets={setsNum}
            footerNote={
              peripherals.length > 0 && !main.has_property_number ? (
                <p className="text-xs text-destructive mt-2 font-medium">
                  Peripherals require the main system unit to have an assigned property number.
                </p>
              ) : null
            }
          />

          {peripherals.map((p, index) => (
            <BundleComponentCard
              key={`peripheral-${index}`}
              title={`Attached to Set/Bundle ${index + 1}`}
              label={`Peripheral ${index + 1}`}
              items={items}
              categories={categories}
              value={p}
              sets={setsNum}
              onChange={(updated) =>
                setPeripherals((prev) => prev.map((x, i) => (i === index ? updated : x)))
              }
              onRemove={() => setPeripherals((prev) => prev.filter((_, i) => i !== index))}
            />
          ))}

          <div>
            <Button
              type="button"
              variant="outline"
              className="gap-2 text-xs"
              onClick={() => setPeripherals((prev) => [...prev, emptyComponent()])}
              disabled={setsNum <= 0}
            >
              <Plus className="size-4" />
              Add to Bundle
            </Button>
          </div>
        </FieldGroup>

        <div className="pt-2 border-t border-border">
          <Button
            type="submit"
            className="w-full sm:w-auto min-w-[200px] flex items-center justify-center gap-2"
            disabled={!isReady || submitting}
          >
            <Save className="w-4 h-4" />
            {submitting ? 'Processing Entry...' : 'Process Bundle Delivery'}
          </Button>
        </div>
      </form>
    </div>
  );
}