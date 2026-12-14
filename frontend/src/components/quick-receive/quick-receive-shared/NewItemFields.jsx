// import React, { useMemo } from 'react';
// import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
// import { Input } from '@/components/ui/input';
// import { Textarea } from '@/components/ui/textarea';
// import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
// import {
//   Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue,
// } from '@/components/ui/select';
// import ImageCaptureInput from '@/components/ImageCaptureInput.jsx';
// import { useObjectUrl } from './formHelpers';

// export default function NewItemFields({
//   categories = [],
//   value,
//   onChange,
//   showTrackingType = true,
//   showExtendedMeta = true,
//   idPrefix = 'item',
// }) {
//   const previewUrl = useObjectUrl(value.image);

//   const categoryOptions = useMemo(
//     () => categories.map((c) => ({ value: String(c.id), label: c.name })),
//     [categories]
//   );

//   const patch = (updates) => onChange({ ...value, ...updates });

//   return (
//     <FieldGroup className="space-y-4">
//       <Field>
//         <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
//           Category <span className="text-destructive">*</span>
//         </FieldLabel>
//         <Select
//           items={categoryOptions}
//           value={value.category_id}
//           onValueChange={(v) => patch({ category_id: v })}
//         >
//           <SelectTrigger className="w-full mt-1.5 bg-card border-border">
//             <SelectValue placeholder="Select Equipment Category..." />
//           </SelectTrigger>
//           <SelectContent className="border-border z-50">
//             <SelectGroup>
//               {categoryOptions.map((opt) => (
//                 <SelectItem key={opt.value} value={opt.value}>
//                   {opt.label}
//                 </SelectItem>
//               ))}
//             </SelectGroup>
//           </SelectContent>
//         </Select>
//       </Field>

//       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//         <Field>
//           <FieldLabel className="text-xs font-medium text-muted-foreground">
//             Item Name <span className="text-destructive">*</span>
//           </FieldLabel>
//           <Input
//             required
//             placeholder="e.g., Mouse, Desktop System Unit"
//             value={value.name}
//             onChange={(e) => patch({ name: e.target.value })}
//             className="mt-1.5 w-full bg-card border-border"
//           />
//         </Field>

//         {showExtendedMeta ? (
//           <Field>
//             <FieldLabel className="text-xs font-medium text-muted-foreground">
//               Brand
//             </FieldLabel>
//             <Input
//               placeholder="e.g., Logitech"
//               value={value.brand}
//               onChange={(e) => patch({ brand: e.target.value })}
//               className="mt-1.5 w-full bg-card border-border"
//             />
//           </Field>
//         ) : (
//           <Field>
//             <FieldLabel className="text-xs font-medium text-muted-foreground">
//               Unit of Measure <span className="text-destructive">*</span>
//             </FieldLabel>
//             <Input
//               required
//               placeholder="unit, set, piece"
//               value={value.unit_of_measure}
//               onChange={(e) => patch({ unit_of_measure: e.target.value })}
//               className="mt-1.5 w-full bg-card border-border"
//             />
//           </Field>
//         )}
//       </div>

//       {showExtendedMeta && (
//         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//           <Field>
//             <FieldLabel className="text-xs font-medium text-muted-foreground">
//               Specifications
//             </FieldLabel>
//             <Textarea
//               placeholder="Bluetooth 5.0, Rechargeable"
//               value={value.specifications}
//               onChange={(e) => patch({ specifications: e.target.value })}
//               className="mt-1.5 w-full bg-card border-border"
//             />
//           </Field>
//           <Field>
//             <FieldLabel className="text-xs font-medium text-muted-foreground">
//               Unit of Measure <span className="text-destructive">*</span>
//             </FieldLabel>
//             <Input
//               required
//               placeholder="piece, box, set"
//               value={value.unit_of_measure}
//               onChange={(e) => patch({ unit_of_measure: e.target.value })}
//               className="mt-1.5 w-full bg-card border-border"
//             />
//           </Field>
//         </div>
//       )}

//       {showTrackingType && (
//         <Field className="pt-1">
//           <FieldLabel className="text-xs font-medium text-muted-foreground mb-1">
//             Tracking Type <span className="text-destructive">*</span>
//           </FieldLabel>
//           <RadioGroup
//             value={value.tracking_type}
//             onValueChange={(v) => patch({ tracking_type: v, serial_numbers: [] })}
//             className="flex flex-row gap-6 pt-1"
//           >
//             <Field orientation="horizontal" className="space-x-2">
//               <RadioGroupItem value="asset" id={`${idPrefix}-tt-asset`} />
//               <FieldLabel htmlFor={`${idPrefix}-tt-asset`} className="font-medium text-xs cursor-pointer text-foreground">
//                 Equipment
//               </FieldLabel>
//             </Field>
//             <Field orientation="horizontal" className="space-x-2">
//               <RadioGroupItem value="consumable" id={`${idPrefix}-tt-consumable`} />
//               <FieldLabel htmlFor={`${idPrefix}-tt-consumable`} className="font-medium text-xs cursor-pointer text-foreground">
//                 Consumable
//               </FieldLabel>
//             </Field>
//           </RadioGroup>
//         </Field>
//       )}

//       <ImageCaptureInput
//         onImageSelected={(file) => patch({ image: file })}
//         currentImageUrl={previewUrl}
//       />

//       {showTrackingType && value.tracking_type === 'consumable' && (
//         <Field>
//           <FieldLabel className="text-xs font-medium text-muted-foreground">
//             Reorder Level Threshold <span className="text-destructive">*</span>
//           </FieldLabel>
//           <Input
//             type="number"
//             min="0"
//             required
//             placeholder="5"
//             value={value.reorder_level}
//             onChange={(e) => patch({ reorder_level: e.target.value })}
//             className="mt-1.5 w-full bg-card border-border"
//           />
//         </Field>
//       )}

//       {(!showTrackingType || value.tracking_type === 'asset') && (
//         <Field>
//           <FieldLabel className="text-xs font-medium text-muted-foreground">
//             Estimated Useful Life (in years)
//           </FieldLabel>
//           <Input
//             type="number"
//             min="0"
//             placeholder="5"
//             value={value.estimated_useful_life}
//             onChange={(e) => patch({ estimated_useful_life: e.target.value })}
//             className="mt-1.5 w-full bg-card border-border"
//           />
//         </Field>
//       )}
//     </FieldGroup>
//   );
// }