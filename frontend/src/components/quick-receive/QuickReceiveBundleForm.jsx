import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Boxes, Plus, Trash2, Save, Globe, Search } from 'lucide-react';
import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import SerialNumberScanner from '../receive/SerialNumberScanner.jsx';
import ItemPickerDialog from '@/components/ItemPickerDialog.jsx';
import PostReceiveAllocationPanel from './PostReceiveAllocationPanel.jsx';
import ImageCaptureInput from '@/components/ImageCaptureInput.jsx';
import ArrivalDatePicker from '../receive/ArrivalDatePicker.jsx';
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

function appendComponentToFormData(formData, prefix, component) {
  formData.append(`${prefix}[item_mode]`, component.item_mode);

  if (component.item_mode === 'existing') {
    if (component.item_id) formData.append(`${prefix}[item_id]`, component.item_id);
  } else {
    if (component.category_id) formData.append(`${prefix}[category_id]`, component.category_id);
    if (component.name) formData.append(`${prefix}[name]`, component.name);
    if (component.unit_of_measure) formData.append(`${prefix}[unit_of_measure]`, component.unit_of_measure);
    if (component.image instanceof File) {
      formData.append(`${prefix}[image]`, component.image);
    }
  }

  if (component.brand) formData.append(`${prefix}[brand]`, component.brand);
  if (component.specifications) formData.append(`${prefix}[specifications]`, component.specifications);
  if (component.type) formData.append(`${prefix}[type]`, component.type);
  if (component.estimated_useful_life) {
    formData.append(`${prefix}[estimated_useful_life]`, component.estimated_useful_life);
  }

  formData.append(`${prefix}[unit_cost]`, component.unit_cost);
  formData.append(`${prefix}[has_property_number]`, component.has_property_number ? '1' : '0');
  formData.append(`${prefix}[has_serial_number]`, component.has_serial_number ? '1' : '0');

  if (component.model) formData.append(`${prefix}[model]`, component.model);
  if (component.manufacturer_name) formData.append(`${prefix}[manufacturer_name]`, component.manufacturer_name);
  if (component.country_of_origin) formData.append(`${prefix}[country_of_origin]`, component.country_of_origin);

  if (component.has_serial_number) {
    component.serial_numbers.forEach((sn, idx) => {
      formData.append(`${prefix}[serial_numbers][${idx}]`, sn);
    });
  }
}

export default function QuickReceiveBundleForm({ categories, items, handleApiCall, onSuccess }) {
  const [sets, setSets] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [main, setMain] = useState(emptyComponent);
  const [peripherals, setPeripherals] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [lastBundleReceipt, setLastBundleReceipt] = useState(null);

  const itemsById = useMemo(() => {
    const map = new Map();
    for (const item of items || []) {
      map.set(String(item.id), item);
    }
    return map;
  }, [items]);

  const setsNum = Number(sets) || 0;

  const isComponentValid = (c) => {
    const basicValid =
      (c.item_mode === 'existing' && c.item_id) ||
      (c.item_mode === 'new' && c.category_id && c.name && c.unit_of_measure);
    const serialValid = !c.has_serial_number || c.serial_numbers.length === setsNum;
    return Boolean(basicValid && c.unit_cost && serialValid);
  };

  const isReady =
    setsNum > 0 &&
    isComponentValid(main) &&
    peripherals.every(isComponentValid) &&
    (peripherals.length === 0 || main.has_property_number);

  const handleBundleSuccess = useCallback(
    (responseData) => {
      setSets('');
      setArrivalDate('');
      setMain(emptyComponent());
      setPeripherals([]);
      setFormError('');

      if (responseData && (responseData.main || responseData.peripherals)) {
        const mainCatalogItem =
          main.item_mode === 'existing'
            ? itemsById.get(String(main.item_id))
            : { name: main.name };

        setLastBundleReceipt({
          ...responseData,
          item: responseData.item || mainCatalogItem || { name: 'Main Unit' },
        });
      }

      if (typeof onSuccess === 'function') {
        onSuccess(responseData);
      }
    },
    [itemsById, main, onSuccess]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isReady) return;
    setSubmitting(true);
    setFormError('');
    setLastBundleReceipt(null);

    const formData = new FormData();
    formData.append('sets', String(setsNum));
    if (arrivalDate) {
      formData.append('arrival_date', arrivalDate);
    }

    appendComponentToFormData(formData, 'main', main);
    peripherals.forEach((p, idx) => {
      appendComponentToFormData(formData, `peripherals[${idx}]`, p);
    });

    const endpoint = '/v1/quick-receive-bundle';

    if (typeof handleApiCall === 'function') {
      let capturedData;
      const promise = handleApiCall(
        endpoint,
        formData,
        (resData) => {
          capturedData = resData;
        },
        'POST'
      );

      if (promise && typeof promise.then === 'function') {
        promise
          .then((resolved) => {
            handleBundleSuccess(capturedData ?? resolved?.data ?? resolved);
          })
          .catch((err) => {
            const message =
              err?.response?.data?.message ||
              err?.response?.data?.error ||
              err?.message ||
              'Unable to process bundle delivery.';
            setFormError(message);
          })
          .finally(() => setSubmitting(false));
      } else {
        handleBundleSuccess(capturedData);
        setSubmitting(false);
      }
    } else {
      api
        .post(endpoint, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        .then((res) => handleBundleSuccess(res?.data))
        .catch((err) => {
          const message =
            err.response?.data?.message ||
            err.response?.data?.error ||
            'Unable to process bundle delivery.';
          setFormError(message);
        })
        .finally(() => setSubmitting(false));
    }
  };

  return (
    <div className="space-y-6">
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

            <Card className="rounded-lg border border-border bg-card shadow-2xs">
              <CardHeader className="border-b border-border py-3 px-4 sm:px-6">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                  Main Unit
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4 sm:p-5">
                <ComponentFields
                  label="Main Component"
                  items={items}
                  categories={categories}
                  value={main}
                  onChange={setMain}
                  sets={setsNum}
                />
                {peripherals.length > 0 && !main.has_property_number && (
                  <p className="text-xs text-destructive mt-3 font-medium flex items-center gap-1.5">
                    Peripherals require the main system unit to have an assigned property number.
                  </p>
                )}
              </CardContent>
            </Card>

            {peripherals.map((p, index) => (
              <Card key={`peripheral-${index}`} className="rounded-lg border border-border bg-card shadow-2xs">
                <CardHeader className="flex flex-row items-center justify-between border-b border-border py-2.5 px-4 sm:px-6">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
                    Attached to Set/Bundle {index + 1}
                  </CardTitle>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => setPeripherals((prev) => prev.filter((_, i) => i !== index))}
                    className="h-7 text-xs gap-1.5"
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </Button>
                </CardHeader>
                <CardContent className="p-4 sm:p-5">
                  <ComponentFields
                    label={`Peripheral ${index + 1}`}
                    items={items}
                    categories={categories}
                    value={p}
                    sets={setsNum}
                    onChange={(updated) =>
                      setPeripherals((prev) => prev.map((x, i) => (i === index ? updated : x)))
                    }
                  />
                </CardContent>
              </Card>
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

          {formError && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {formError}
            </p>
          )}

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

      {lastBundleReceipt && (
        <PostReceiveAllocationPanel
          receipt={lastBundleReceipt}
          handleApiCall={handleApiCall}
          onDismiss={() => setLastBundleReceipt(null)}
          onCompleted={() => {
            if (typeof onSuccess === 'function') onSuccess();
          }}
        />
      )}
    </div>
  );
}

function ComponentFields({ label, items, categories, value, onChange, sets }) {
  const categoryOptions = useMemo(
    () => (categories || []).map((c) => ({ value: String(c.id), label: c.name })),
    [categories]
  );

  const previewUrl = useMemo(() => {
    if (!(value.image instanceof File)) return null;
    return URL.createObjectURL(value.image);
  }, [value.image]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  return (
    <FieldGroup className="space-y-4">
      <RadioGroup
        value={value.item_mode}
        onValueChange={(v) => onChange({ ...value, item_mode: v, item_id: '', serial_numbers: [] })}
        className="flex flex-col sm:flex-row gap-3 sm:gap-6 border-b border-border/60 pb-3"
      >
        <Field orientation="horizontal" className="space-x-2">
          <RadioGroupItem value="new" id={`bundle-mode-new-${label}`} />
          <FieldLabel htmlFor={`bundle-mode-new-${label}`} className="font-medium text-xs sm:text-sm cursor-pointer text-foreground">
            New Item
          </FieldLabel>
        </Field>
        <Field orientation="horizontal" className="space-x-2">
          <RadioGroupItem value="existing" id={`bundle-mode-existing-${label}`} />
          <FieldLabel htmlFor={`bundle-mode-existing-${label}`} className="font-medium text-xs sm:text-sm cursor-pointer text-foreground">
            Existing Item
          </FieldLabel>
        </Field>
      </RadioGroup>

      {value.item_mode === 'existing' ? (
        <Field className="w-full max-w-full min-w-0 items-stretch">
          <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Search className="w-3.5 h-3.5 text-muted-foreground" />
            Select {label} <span className="text-destructive">*</span>
          </FieldLabel>
          <div className="mt-1.5 w-full max-w-full min-w-0 block">
            <ItemPickerDialog
              items={items}
              categories={categories}
              value={value.item_id}
              filterTrackingType="asset"
              onSelect={(item) => onChange({ ...value, item_id: item ? String(item.id) : '' })}
            />
          </div>
        </Field>
      ) : (
        <FieldGroup className="space-y-4">
          <Field>
            <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              Category <span className="text-destructive">*</span>
            </FieldLabel>
            <Select
              items={categoryOptions}
              value={value.category_id}
              onValueChange={(v) => onChange({ ...value, category_id: v })}
            >
              <SelectTrigger className="w-full mt-1.5">
                <SelectValue placeholder="Select Equipment Category..." />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {categoryOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field>
              <FieldLabel className="text-xs font-medium text-muted-foreground">
                Item Name <span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                required
                placeholder="Desktop System Unit"
                value={value.name}
                onChange={(e) => onChange({ ...value, name: e.target.value })}
                className="mt-1.5 w-full"
              />
            </Field>
            <Field>
              <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                Unit of Measure <span className="text-destructive">*</span>
              </FieldLabel>
              <Input
                required
                placeholder="unit, set, piece"
                value={value.unit_of_measure}
                onChange={(e) => onChange({ ...value, unit_of_measure: e.target.value })}
                className="mt-1.5 w-full"
              />
            </Field>
          </div>

          <ImageCaptureInput
            onImageSelected={(file) => onChange({ ...value, image: file })}
            currentImageUrl={previewUrl}
          />
        </FieldGroup>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Field>
          <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            Unit Cost<span className="text-destructive">*</span>
          </FieldLabel>
          <Input
            type="number"
            step="0.01"
            min="0"
            required
            placeholder="0.00"
            value={value.unit_cost}
            onChange={(e) => onChange({ ...value, unit_cost: e.target.value })}
            className="mt-1.5 w-full"
          />
        </Field>

        <Field className="flex flex-col gap-1.5 rounded-md border border-border bg-card p-3">
          <div className="flex items-center gap-3">
            <Switch
              checked={value.has_property_number}
              onCheckedChange={(c) => onChange({ ...value, has_property_number: c })}
            />
            <FieldLabel className="cursor-pointer text-xs font-semibold text-foreground">
              Assign Property Number
            </FieldLabel>
          </div>
        </Field>

        <Field className="flex flex-col gap-1.5 rounded-md border border-border bg-card p-3">
          <div className="flex items-center gap-3">
            <Switch
              checked={value.has_serial_number}
              onCheckedChange={(c) =>
                onChange({
                  ...value,
                  has_serial_number: c,
                  serial_numbers: c ? value.serial_numbers : [],
                })
              }
            />
            <FieldLabel className="cursor-pointer text-xs font-semibold text-foreground">
              Track Serial Numbers
            </FieldLabel>
          </div>
        </Field>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Field>
          <FieldLabel className="text-xs font-medium text-muted-foreground">Model</FieldLabel>
          <Input
            placeholder="OptiPlex 7090"
            value={value.model}
            onChange={(e) => onChange({ ...value, model: e.target.value })}
            className="mt-1.5 w-full"
          />
        </Field>
        <Field>
          <FieldLabel className="text-xs font-medium text-muted-foreground">Manufacturer</FieldLabel>
          <Input
            placeholder="Dell Inc."
            value={value.manufacturer_name}
            onChange={(e) => onChange({ ...value, manufacturer_name: e.target.value })}
            className="mt-1.5 w-full"
          />
        </Field>
        <Field>
          <FieldLabel className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Globe className="w-3.5 h-3.5" />
            Country of Origin
          </FieldLabel>
          <Input
            placeholder="Philippines, Japan"
            value={value.country_of_origin}
            onChange={(e) => onChange({ ...value, country_of_origin: e.target.value })}
            className="mt-1.5 w-full"
          />
        </Field>
      </div>

      {value.item_mode === 'new' && (
        <Field>
          <FieldLabel className="text-xs font-medium text-muted-foreground">
            Estimated Useful Life (in years)
          </FieldLabel>
          <Input
            placeholder="5"
            value={value.estimated_useful_life}
            onChange={(e) => onChange({ ...value, estimated_useful_life: e.target.value })}
            className="mt-1.5 w-full"
          />
        </Field>
      )}

      {value.has_serial_number && sets > 0 && (
        <Field className="pt-2">
          <FieldLabel className="text-xs font-medium text-muted-foreground mb-1.5">
            Serial Numbers <span className="text-destructive">*</span> ({sets} needed)
          </FieldLabel>
          <SerialNumberScanner
            quantity={sets}
            serials={value.serial_numbers}
            onChange={(serials) => onChange({ ...value, serial_numbers: serials })}
          />
        </Field>
      )}
    </FieldGroup>
  );
}