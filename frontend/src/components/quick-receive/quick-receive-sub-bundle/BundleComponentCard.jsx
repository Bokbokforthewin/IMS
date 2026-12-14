// // src/components/quick-receive/quick-receive-sub-bundle/BundleComponentCard.jsx
// import React from 'react';
// import { Trash2, Search } from 'lucide-react';
// import { Field, FieldLabel, FieldGroup } from '@/components/ui/field';
// import { Input } from '@/components/ui/input';
// import { Button } from '@/components/ui/button';
// import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
// import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
// import ItemPickerDialog from '@/components/ItemPickerDialog.jsx';
// import NewItemFields from '../quick-receive-shared/NewItemFields.jsx';
// import AssetTrackingFields from '../quick-receive-shared/AssetTrackingFields.jsx';

// export default function BundleComponentCard({
//   title,
//   label,
//   items = [],
//   categories = [],
//   value,
//   onChange,
//   sets,
//   onRemove,
//   footerNote,
// }) {
//   const patch = (updates) => onChange({ ...value, ...updates });

//   return (
//     <Card className="rounded-lg border border-border bg-card shadow-2xs">
//       <CardHeader className="flex flex-row items-center justify-between border-b border-border py-2.5 px-4 sm:px-6">
//         <CardTitle className="text-sm font-semibold flex items-center gap-2 text-foreground">
//           {title}
//         </CardTitle>
//         {onRemove && (
//           <Button
//             type="button"
//             variant="destructive"
//             size="sm"
//             onClick={onRemove}
//             className="h-7 text-xs gap-1.5"
//           >
//             <Trash2 className="size-3.5" />
//             Remove
//           </Button>
//         )}
//       </CardHeader>

//       <CardContent className="p-4 sm:p-5">
//         <FieldGroup className="space-y-4">
//           <RadioGroup
//             value={value.item_mode}
//             onValueChange={(v) => patch({ item_mode: v, item_id: '', serial_numbers: [] })}
//             className="flex flex-col sm:flex-row gap-3 sm:gap-6 border-b border-border/60 pb-3"
//           >
//             <Field orientation="horizontal" className="space-x-2">
//               <RadioGroupItem value="new" id={`bundle-mode-new-${label}`} />
//               <FieldLabel htmlFor={`bundle-mode-new-${label}`} className="font-medium text-xs sm:text-sm cursor-pointer text-foreground">
//                 New Item
//               </FieldLabel>
//             </Field>
//             <Field orientation="horizontal" className="space-x-2">
//               <RadioGroupItem value="existing" id={`bundle-mode-existing-${label}`} />
//               <FieldLabel htmlFor={`bundle-mode-existing-${label}`} className="font-medium text-xs sm:text-sm cursor-pointer text-foreground">
//                 Existing Item
//               </FieldLabel>
//             </Field>
//           </RadioGroup>

//           {value.item_mode === 'existing' ? (
//             <Field className="w-full max-w-full min-w-0 items-stretch">
//               <FieldLabel className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
//                 <Search className="w-3.5 h-3.5 text-muted-foreground" />
//                 Select {label} <span className="text-destructive">*</span>
//               </FieldLabel>
//               <div className="mt-1.5 w-full max-w-full min-w-0 block">
//                 <ItemPickerDialog
//                   items={items}
//                   categories={categories}
//                   value={value.item_id}
//                   filterTrackingType="asset"
//                   onSelect={(item) => patch({ item_id: item ? String(item.id) : '' })}
//                 />
//               </div>
//             </Field>
//           ) : (
//             <NewItemFields
//               categories={categories}
//               value={value}
//               onChange={onChange}
//               showTrackingType={false}
//               showExtendedMeta={false}
//               idPrefix={`bundle-${label}`}
//             />
//           )}

//           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//             <Field>
//               <FieldLabel className="text-xs font-medium text-muted-foreground">
//                 Unit Cost <span className="text-destructive">*</span>
//               </FieldLabel>
//               <Input
//                 type="number"
//                 step="0.01"
//                 min="0"
//                 required
//                 placeholder="0.00"
//                 value={value.unit_cost}
//                 onChange={(e) => patch({ unit_cost: e.target.value })}
//                 className="mt-1.5 w-full"
//               />
//             </Field>
//           </div>

//           <AssetTrackingFields
//             value={value}
//             onChange={onChange}
//             expectedCount={sets}
//             serialLabelSuffix={sets > 0 ? `(${sets} needed)` : ''}
//           />

//           {footerNote}
//         </FieldGroup>
//       </CardContent>
//     </Card>
//   );
// }