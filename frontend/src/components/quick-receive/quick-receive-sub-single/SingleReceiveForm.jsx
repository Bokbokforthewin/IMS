// import React, { useState, useMemo, useCallback } from 'react';
// import { Save, PackageCheck, Layers } from 'lucide-react';
// import { Field, FieldLabel, FieldGroup, FieldSet, FieldLegend } from '@/components/ui/field';
// import { Input } from '@/components/ui/input';
// import { Button } from '@/components/ui/button';
// import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
// import ItemPickerDialog from '@/components/ItemPickerDialog.jsx';
// import ArrivalDatePicker from '../../receive/ArrivalDatePicker.jsx';
// import NewItemFields from '../quick-receive-shared/NewItemFields.jsx';
// import AssetTrackingFields from '../quick-receive-shared/AssetTrackingFields.jsx';
// import { appendAssetFields } from '../quick-receive-shared/formHelpers';
// import api from '@/api/client';

// function emptySingleForm() {
//   return {
//     item_mode: 'new',
//     item_id: '',
//     category_id: '',
//     name: '',
//     brand: '',
//     specifications: '',
//     type: '',
//     unit_of_measure: '',
//     reorder_level: '5',
//     tracking_type: 'consumable',
//     estimated_useful_life: '',
//     unit_cost: '',
//     arrival_date: '',
//     quantity: '',
//     has_property_number: false,
//     has_serial_number: true,
//     model: '',
//     manufacturer_name: '',
//     country_of_origin: '',
//     serial_numbers: [],
//     image: null,
//   };
// }

// export default function SingleReceiveForm({ categories = [], items = [], handleApiCall }) {
//   const [form, setForm] = useState(emptySingleForm);
//   const [submitting, setSubmitting] = useState(false);
//   const [formError, setFormError] = useState('');

//   const itemsById = useMemo(() => {
//     const map = new Map();
//     for (const item of items) map.set(String(item.id), item);
//     return map;
//   }, [items]);

//   const existingItem = form.item_mode === 'existing' ? itemsById.get(String(form.item_id)) : null;
//   const trackingType = form.item_mode === 'existing'
//     ? existingItem?.tracking_type
//     : form.tracking_type;
//   const isAsset = trackingType === 'asset';
//   const quantity = Number(form.quantity) || 0;
//   const serials = form.serial_numbers || [];

//   const updateForm = useCallback((patch) => {
//     setFormError('');
//     setForm((prev) => ({ ...prev, ...patch }));
//   }, []);

//   const resetForm = useCallback(() => {
//     setForm(emptySingleForm());
//     setFormError('');
//   }, []);

//   const handleSubmit = (e) => {
//     e.preventDefault();
//     setFormError('');

//     if (form.item_mode === 'new' && !form.category_id) {
//       setFormError('Please select a category for the new item.');
//       return;
//     }
//     if (form.item_mode === 'existing' && !form.item_id) {
//       setFormError('Please select an existing catalog item.');
//       return;
//     }
//     if (isAsset && form.has_serial_number && serials.length !== quantity) {
//       setFormError(`Please enter all ${quantity} serial number(s) before submitting.`);
//       return;
//     }

//     setSubmitting(true);

//     const formData = new FormData();
//     formData.append('item_mode', form.item_mode);

//     if (form.item_mode === 'existing') {
//       formData.append('item_id', form.item_id);
//     } else {
//       formData.append('category_id', form.category_id);
//       formData.append('name', form.name);
//       formData.append('unit_of_measure', form.unit_of_measure);
//       formData.append('tracking_type', form.tracking_type);
//       formData.append('reorder_level', String(Number(form.reorder_level)));
//       if (form.image instanceof File) formData.append('image', form.image);
//     }

//     if (form.brand) formData.append('brand', form.brand);
//     if (form.specifications) formData.append('specifications', form.specifications);
//     if (form.type) formData.append('type', form.type);
//     if (form.estimated_useful_life) formData.append('estimated_useful_life', form.estimated_useful_life);

//     formData.append('unit_cost', form.unit_cost);
//     if (form.arrival_date) formData.append('arrival_date', form.arrival_date);
//     formData.append('quantity', form.quantity);

//     if (isAsset) {
//       appendAssetFields(formData, '', form, quantity);
//     }

//     const endpoint = '/v1/quick-receive';

//     if (typeof handleApiCall === 'function') {
//       handleApiCall(endpoint, formData, resetForm, 'POST').finally(() => setSubmitting(false));
//     } else {
//       api.post(endpoint, formData, {
//         headers: { 'Content-Type': 'multipart/form-data' },
//       })
//         .then(resetForm)
//         .catch((err) => {
//           setFormError(
//             err.response?.data?.message ||
//               err.response?.data?.error ||
//               'Unable to save receiving entry.'
//           );
//         })
//         .finally(() => setSubmitting(false));
//     }
//   };

//   return (
//     <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-sm space-y-5">
//       <div className="flex items-center gap-2 border-b border-border pb-3">
//         <PackageCheck className="h-4 w-4 text-primary shrink-0" />
//         <h3 className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
//           Item Encoding
//         </h3>
//       </div>

//       <form onSubmit={handleSubmit} className="space-y-6">
//         <FieldSet className="space-y-4">
//           <RadioGroup
//             value={form.item_mode}
//             onValueChange={(v) => updateForm({ item_mode: v, item_id: '', category_id: '', serial_numbers: [] })}
//             className="flex flex-col sm:flex-row gap-3 sm:gap-6 border-b border-border/60 pb-4"
//           >
//             <Field orientation="horizontal" className="space-x-2">
//               <RadioGroupItem value="new" id="single-mode-new" />
//               <FieldLabel htmlFor="single-mode-new" className="font-medium text-xs sm:text-sm cursor-pointer text-foreground">
//                 New Item
//               </FieldLabel>
//             </Field>
//             <Field orientation="horizontal" className="space-x-2">
//               <RadioGroupItem value="existing" id="single-mode-existing" />
//               <FieldLabel htmlFor="single-mode-existing" className="font-medium text-xs sm:text-sm cursor-pointer text-foreground">
//                 Existing Item
//               </FieldLabel>
//             </Field>
//           </RadioGroup>

//           {form.item_mode === 'existing' ? (
//             <Field className="w-full col-span-full">
//               <FieldLabel className="text-xs font-medium text-muted-foreground">
//                 Select Catalog Item <span className="text-destructive">*</span>
//               </FieldLabel>
//               <div className="mt-1.5 w-full block">
//                 <ItemPickerDialog
//                   items={items}
//                   categories={categories}
//                   value={form.item_id}
//                   onSelect={(item) => updateForm({ item_id: String(item.id), serial_numbers: [] })}
//                 />
//               </div>
//             </Field>
//           ) : (
//             <NewItemFields
//               categories={categories}
//               value={form}
//               onChange={updateForm}
//               idPrefix="single"
//             />
//           )}
//         </FieldSet>

//         <FieldSet className="space-y-4 pt-2 border-t border-border">
//           <FieldLegend className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
//             <Layers className="w-4 h-4 text-primary shrink-0" />
//             Receiving & Financial Details
//           </FieldLegend>

//           <FieldGroup className="space-y-4">
//             <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
//               <Field>
//                 <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
//                   Unit Cost (₱) <span className="text-destructive">*</span>
//                 </FieldLabel>
//                 <Input
//                   type="number"
//                   step="0.01"
//                   min="0"
//                   required
//                   placeholder="0.00"
//                   value={form.unit_cost}
//                   onChange={(e) => updateForm({ unit_cost: e.target.value })}
//                   className="mt-1.5 w-full bg-card border-border"
//                 />
//               </Field>
//               <Field>
//                 <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
//                   Arrival Date <span className="text-destructive">*</span>
//                 </FieldLabel>
//                 <ArrivalDatePicker
//                   value={form.arrival_date}
//                   onChange={(dateStr) => updateForm({ arrival_date: dateStr })}
//                   required
//                 />
//               </Field>
//               <Field>
//                 <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
//                   Quantity <span className="text-destructive">*</span>
//                 </FieldLabel>
//                 <Input
//                   type="number"
//                   min="1"
//                   required
//                   placeholder="10"
//                   value={form.quantity}
//                   onChange={(e) => updateForm({ quantity: e.target.value, serial_numbers: [] })}
//                   className="mt-1.5 w-full bg-card border-border"
//                 />
//               </Field>
//             </div>

//             {isAsset && (
//               <AssetTrackingFields
//                 value={form}
//                 onChange={updateForm}
//                 expectedCount={quantity}
//               />
//             )}
//           </FieldGroup>
//         </FieldSet>

//         {formError && (
//           <p role="alert" className="text-xs font-medium text-destructive">
//             {formError}
//           </p>
//         )}

//         <div className="pt-2">
//           <Button
//             type="submit"
//             className="w-full sm:w-auto min-w-[200px] flex items-center justify-center gap-2"
//             disabled={submitting || (isAsset && form.has_serial_number && serials.length !== quantity)}
//           >
//             <Save className="w-4 h-4" />
//             {submitting ? 'Processing Entry...' : 'Save Item & Receive Stock'}
//           </Button>
//         </div>
//       </form>
//     </div>
//   );
// }