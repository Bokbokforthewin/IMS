import React, { useState, useRef, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Trash2, Keyboard } from 'lucide-react';

function isAndroidDevice() {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

export default function SerialNumberScanner({ quantity = 0, serials = [], onChange }) {
  const [current, setCurrent] = useState('');
  const [error, setError] = useState('');
  const [showKeyboardHint, setShowKeyboardHint] = useState(true);

  const inputRef = useRef(null);
  const lastAddedRef = useRef({ value: '', time: 0 });

  const isAndroid = useMemo(() => isAndroidDevice(), []);

  const list = Array.isArray(serials) ? serials : [];
  const maxQty = Number(quantity) || 0;
  const remaining = Math.max(0, maxQty - list.length);

  const commitSerial = (raw) => {
    const cleaned = String(raw ?? '').trim();
    if (!cleaned) return false;

    if (remaining <= 0) {
      setError(`Maximum of ${maxQty} serial number(s) reached.`);
      return false;
    }

    const normalized = cleaned.toLowerCase();
    const now = Date.now();

    const alreadyExists = list.some(
      (item) => String(item ?? '').trim().toLowerCase() === normalized
    );
    const rapidDoubleScan =
      lastAddedRef.current.value === normalized &&
      now - lastAddedRef.current.time < 600;

    if (alreadyExists || rapidDoubleScan) {
      setError(`Duplicate serial "${cleaned}" was not added.`);
      setCurrent('');
      requestAnimationFrame(() => inputRef.current?.focus());
      return false;
    }

    lastAddedRef.current = { value: normalized, time: now };
    setError('');
    onChange?.([...list, cleaned]);
    setCurrent('');
    requestAnimationFrame(() => inputRef.current?.focus());
    return true;
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    if (error) setError('');

    if (val.includes('\n') || val.includes('\r')) {
      const [firstPart] = val.split(/[\r\n]+/);
      if (firstPart.trim()) {
        commitSerial(firstPart);
      } else {
        setCurrent('');
      }
      return;
    }

    setCurrent(val);
  };

  const handleBeforeInput = (e) => {
    if (
      e.inputType === 'insertParagraph' ||
      e.inputType === 'insertLineBreak'
    ) {
      e.preventDefault();
      commitSerial(current);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault();
      e.stopPropagation();
      commitSerial(current);
    }
  };

  const handleRemove = (index) => {
    setError('');
    onChange?.(list.filter((_, i) => i !== index));
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  return (
    <div className="space-y-3">
      {isAndroid && showKeyboardHint && (
        <div className="flex items-start justify-between gap-2 rounded-lg border border-border bg-muted/40 p-2.5 text-xs text-muted-foreground">
          <div className="flex items-start gap-2 min-w-0">
            <Keyboard className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <p className="leading-snug">
              Using a USB scanner on Android? Turn on{' '}
              <span className="font-semibold text-foreground">
                Show virtual keyboard
              </span>{' '}
              in your phone's{' '}
              <span className="font-medium text-foreground">
                Physical keyboard
              </span>{' '}
              settings so the on-screen keyboard stays available for other fields.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowKeyboardHint(false)}
            className="text-[11px] font-medium text-muted-foreground hover:text-foreground shrink-0"
          >
            Hide
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <Input
          ref={inputRef}
          type="text"
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
          value={current}
          onChange={handleInputChange}
          onBeforeInput={handleBeforeInput}
          onKeyDown={handleKeyDown}
          placeholder={
            remaining > 0
              ? `Scan or type serial number (${remaining} remaining)`
              : 'All serial numbers entered'
          }
          disabled={remaining <= 0}
          className="flex-1 min-w-0"
        />
        <Button
          type="button"
          onClick={() => commitSerial(current)}
          disabled={!current.trim() || remaining <= 0}
          className="w-full sm:w-auto shrink-0"
        >
          Add
        </Button>
      </div>

      {error && (
        <p className="text-xs font-medium text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/40 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <th className="py-2 px-3 w-12">#</th>
              <th className="py-2 px-3">Serial Number</th>
              <th className="py-2 px-3 w-20 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {list.length === 0 ? (
              <tr>
                <td
                  colSpan={3}
                  className="py-6 px-3 text-center text-xs text-muted-foreground"
                >
                  No serial numbers scanned yet.
                </td>
              </tr>
            ) : (
              list.map((s, i) => (
                <tr key={`${s}-${i}`} className="hover:bg-muted/25">
                  <td className="py-2 px-3 font-mono text-muted-foreground">
                    {i + 1}
                  </td>
                  <td className="py-2 px-3 font-mono font-medium text-foreground break-all">
                    {s}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemove(i)}
                      className="h-7 px-2 text-muted-foreground hover:text-destructive"
                      aria-label={`Delete serial ${s}`}
                    >
                      <Trash2 className="size-3.5" />
                      <span className="sr-only">Delete serial {s}</span>
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground">
        {list.length} of {maxQty} entered
      </p>
    </div>
  );
}