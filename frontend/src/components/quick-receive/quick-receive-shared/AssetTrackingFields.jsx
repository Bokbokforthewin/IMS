// import React from 'react';
// import { ShieldCheck, Globe } from 'lucide-react';
// import { Field, FieldLabel, FieldGroup, FieldSet, FieldLegend } from '@/components/ui/field';
// import { Input } from '@/components/ui/input';
// import { Switch } from '@/components/ui/switch';
// import SerialNumberScanner from '../../receive/SerialNumberScanner.jsx';

// export default function AssetTrackingFields({
//   value,
//   onChange,
//   expectedCount,
//   serialLabelSuffix = '',
// }) {
//   const patch = (updates) => onChange({ ...value, ...updates });

//   return (
//     <FieldSet className="rounded-lg border border-border bg-muted/30 p-4 space-y-4">
//       <FieldLegend className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground border-b border-border pb-2">
//         <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
//         Equipment & Serial Tracking
//       </FieldLegend>

//       <FieldGroup className="space-y-4">
//         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//           <Field className="flex flex-col gap-1.5 rounded-md border border-border bg-card p-3">
//             <div className="flex items-center gap-3">
//               <Switch
//                 checked={Boolean(value.has_property_number)}
//                 onCheckedChange={(checked) => patch({ has_property_number: checked })}
//               />
//               <FieldLabel className="cursor-pointer text-xs font-semibold text-foreground">
//                 Assign Property Number
//               </FieldLabel>
//             </div>
//           </Field>

//           <Field className="flex flex-col gap-1.5 rounded-md border border-border bg-card p-3">
//             <div className="flex items-center gap-3">
//               <Switch
//                 checked={Boolean(value.has_serial_number)}
//                 onCheckedChange={(checked) =>
//                   patch({
//                     has_serial_number: checked,
//                     serial_numbers: checked ? value.serial_numbers || [] : [],
//                   })
//                 }
//               />
//               <FieldLabel className="cursor-pointer text-xs font-semibold text-foreground">
//                 Track Serial Numbers
//               </FieldLabel>
//             </div>
//           </Field>
//         </div>

//         <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
//           <Field>
//             <FieldLabel className="text-xs font-medium text-muted-foreground">Model</FieldLabel>
//             <Input
//               placeholder="Latitude 5420"
//               value={value.model || ''}
//               onChange={(e) => patch({ model: e.target.value })}
//               className="mt-1.5 w-full bg-card border-border"
//             />
//           </Field>
//           <Field>
//             <FieldLabel className="text-xs font-medium text-muted-foreground">Manufacturer</FieldLabel>
//             <Input
//               placeholder="Dell Inc."
//               value={value.manufacturer_name || ''}
//               onChange={(e) => patch({ manufacturer_name: e.target.value })}
//               className="mt-1.5 w-full bg-card border-border"
//             />
//           </Field>
//           <Field>
//             <FieldLabel className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
//               <Globe className="w-3.5 h-3.5" />
//               Country of Origin
//             </FieldLabel>
//             <Input
//               placeholder="Philippines, Japan"
//               value={value.country_of_origin || ''}
//               onChange={(e) => patch({ country_of_origin: e.target.value })}
//               className="mt-1.5 w-full bg-card border-border"
//             />
//           </Field>
//         </div>

//         {value.has_serial_number && expectedCount > 0 && (
//           <Field className="pt-2">
//             <FieldLabel className="text-xs font-medium text-muted-foreground mb-1.5">
//               Serial Numbers <span className="text-destructive">*</span> {serialLabelSuffix}
//             </FieldLabel>
//             <SerialNumberScanner
//               quantity={expectedCount}
//               serials={value.serial_numbers || []}
//               onChange={(serials) => patch({ serial_numbers: serials })}
//             />
//           </Field>
//         )}
//       </FieldGroup>
//     </FieldSet>
//   );
// }