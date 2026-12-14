// import { useState, useEffect } from 'react';

// export function useObjectUrl(file) {
//   const [url, setUrl] = useState(null);

//   useEffect(() => {
//     if (!(file instanceof File)) {
//       setUrl(null);
//       return;
//     }
//     const nextUrl = URL.createObjectURL(file);
//     setUrl(nextUrl);
//     return () => URL.revokeObjectURL(nextUrl);
//   }, [file]);

//   return url;
// }

// export function appendAssetFields(formData, prefix, asset, expectedSerialCount) {
//   const key = (field) => (prefix ? `${prefix}[${field}]` : field);

//   formData.append(key('has_property_number'), asset.has_property_number ? '1' : '0');
//   formData.append(key('has_serial_number'), asset.has_serial_number ? '1' : '0');
//   if (asset.model) formData.append(key('model'), asset.model);
//   if (asset.manufacturer_name) formData.append(key('manufacturer_name'), asset.manufacturer_name);
//   if (asset.country_of_origin) formData.append(key('country_of_origin'), asset.country_of_origin);

//   if (asset.has_serial_number) {
//     const serials = (asset.serial_numbers || []).slice(0, expectedSerialCount);
//     serials.forEach((sn, idx) => {
//       formData.append(`${key('serial_numbers')}[${idx}]`, sn);
//     });
//   }
// }