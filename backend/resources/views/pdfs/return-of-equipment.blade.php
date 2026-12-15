<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Return of Equipment Form - {{ $transfer->document_number ?? $transfer->id }}</title>
  <style>
    @page {
      margin: 28px 34px 42px 34px;
    }

    body {
      font-family: DejaVu Sans, Arial, Helvetica, sans-serif;
      font-size: 10px;
      color: #111827;
      margin: 0;
      padding: 0;
    }

    .form-title {
      text-align: center;
      font-size: 11px;
      font-weight: bold;
      letter-spacing: 0.4px;
      margin-bottom: 6px;
      padding: 5px 8px;
      background-color: #e3edf6;
      border: 1px solid #1f2937;
      text-transform: uppercase;
    }

    table.form-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }

    table.form-table td,
    table.form-table th {
      border: 1px solid #1f2937;
      padding: 5px 7px;
      vertical-align: top;
      word-wrap: break-word;
      overflow-wrap: break-word;
      word-break: break-word;
    }

    .label-cell {
      font-weight: bold;
      color: #111827;
      background-color: #e3edf6;
      white-space: nowrap;
    }

    .value-cell {
      background-color: #ffffff;
    }

    .section-header {
      text-align: center;
      font-weight: bold;
      background-color: #e3edf6;
      padding: 4px 6px;
    }

    .notes-cell {
      min-height: 95px;
      height: 95px;
      white-space: pre-line;
      line-height: 1.45;
      background-color: #ffffff;
    }

    .sig-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      margin-top: 14px;
    }

    .sig-table th,
    .sig-table td {
      border: 1px solid #1f2937;
      padding: 6px 8px;
      word-wrap: break-word;
      overflow-wrap: break-word;
    }

    .sig-table th {
      text-align: center;
      font-weight: bold;
      background-color: #e3edf6;
    }

    .sig-space {
      height: 44px;
    }

    .sig-name {
      text-align: center;
      font-weight: bold;
      font-size: 10px;
      text-transform: uppercase;
    }

    .sig-sub {
      text-align: center;
      font-size: 9px;
      color: #374151;
    }

    .form-code {
      text-align: right;
      font-size: 8.5px;
      font-weight: bold;
      margin-top: 3px;
      letter-spacing: 0.3px;
    }

    .footer-note {
      position: fixed;
      bottom: -24px;
      left: 0;
      right: 0;
      text-align: center;
      font-size: 8px;
      color: #4b5563;
      line-height: 1.35;
    }
  </style>
</head>
<body>
  <div class="form-title">Return of Equipment Form</div>

  <table class="form-table">
    <colgroup>
      <col style="width: 17%;">
      <col style="width: 33%;">
      <col style="width: 17%;">
      <col style="width: 33%;">
    </colgroup>

    <tr>
      <td class="label-cell">Handed over by:</td>
      <td class="value-cell">{{ $handedOverBy }}</td>
      <td class="label-cell">Taken over by:</td>
      <td class="value-cell">{{ $takenOverBy }}</td>
    </tr>

    <tr>
      <td colspan="4" class="section-header">Subject matter of handover</td>
    </tr>

    <tr>
      <td class="label-cell">Brand:</td>
      <td class="value-cell">{{ $brand }}</td>
      <td class="label-cell">Model:</td>
      <td class="value-cell">{{ $model }}</td>
    </tr>

    <tr>
      <td class="label-cell">Serial Number:</td>
      <td class="value-cell">{{ $serialNumber }}</td>
      <td class="label-cell">Other:</td>
      <td class="value-cell">{{ $other }}</td>
    </tr>

    <tr>
      <td colspan="4" class="label-cell">Notes:</td>
    </tr>
    <tr>
      <td colspan="4" class="notes-cell">{{ $notesText }}</td>
    </tr>

    <tr>
      <td class="label-cell">Division:</td>
      <td class="value-cell">{{ $division }}</td>
      <td class="label-cell">Unit/Cluster:</td>
      <td class="value-cell">{{ $unitCluster }}</td>
    </tr>

    <tr>
      <td class="label-cell">Date:</td>
      <td colspan="3" class="value-cell">{{ $dateDisplay }}</td>
    </tr>
  </table>

  <table class="sig-table">
    <colgroup>
      <col style="width: 50%;">
      <col style="width: 50%;">
    </colgroup>
    <thead>
      <tr>
        <th>ICTU Personnel</th>
        <th>CLIENT</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>
          <div class="sig-space"></div>
          <div class="sig-name">{{ $ictuName }}</div>
          <div class="sig-sub">{{ $ictuDesignation }}</div>
          <div class="sig-sub">Signature over Printed Name</div>
        </td>
        <td>
          <div class="sig-space"></div>
          <div class="sig-name">{{ $clientName }}</div>
          <div class="sig-sub">{{ $clientDesignation }}</div>
          <div class="sig-sub">Signature over Printed Name</div>
        </td>
      </tr>
    </tbody>
  </table>

  <div class="form-code">DOH-CHDNIR-MSD-SOP-21 FORM 1</div>

  <div class="footer-note">
    Exclusively owned by DOH CHDNIR. No part of this document shall be reproduced without the written approval of the DOH Quality Management Representative.
  </div>
</body>
</html>