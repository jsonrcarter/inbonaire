import { useState, useCallback } from "react";
import Papa from "papaparse";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Download,
  ArrowRight,
  Info,
  Loader2,
  X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export interface TargetField {
  key: string;
  label: string;
  required: boolean;
  description?: string;
}

export interface MappedRow {
  [key: string]: unknown;
  _valid: boolean;
  _errors: string[];
  _original: Record<string, string>;
  _rowIndex: number;
}

export interface ImportResult {
  successCount: number;
  skippedCount: number;
  skippedRows: Array<{ name: string; reason: string; data: Record<string, unknown> }>;
}

interface CSVColumnMapperProps {
  targetFields: TargetField[];
  onImport: (rows: MappedRow[]) => Promise<ImportResult>;
  itemTypeName?: string;
  downloadTemplateFn?: () => void;
}

// Known POS system column mappings
const POS_PROFILES: Record<
  string,
  {
    name: string;
    fingerprints: string[];
    mappings: Record<string, string>;
  }
> = {
  lightspeed: {
    name: "Lightspeed",
    fingerprints: ["systemsku", "customsku", "suppliercost"],
    mappings: {
      "description": "name",
      "longdescription": "description",
      "defaultcost": "price",
      "category": "category",
      "qtyonhand": "stockQuantity",
      "systemsku": "sku",
    },
  },
  square: {
    name: "Square",
    fingerprints: ["token", "item name", "variation name"],
    mappings: {
      "item name": "name",
      "description": "description",
      "price": "price",
      "category": "category",
      "current quantity": "stockQuantity",
      "sku": "sku",
    },
  },
  shopify: {
    name: "Shopify",
    fingerprints: ["handle", "variant sku", "variant price"],
    mappings: {
      "title": "name",
      "body (html)": "description",
      "variant price": "price",
      "type": "category",
      "variant inventory qty": "stockQuantity",
      "variant sku": "sku",
      "image src": "imageUrl",
    },
  },
  loyverse: {
    name: "Loyverse",
    fingerprints: ["item name", "variant name", "retail price"],
    mappings: {
      "item name": "name",
      "description": "description",
      "retail price": "price",
      "category": "category",
      "in stock": "stockQuantity",
    },
  },
  cscart: {
    name: "CS-Cart",
    fingerprints: ["product id", "product name", "list price"],
    mappings: {
      "product name": "name",
      "product description": "description",
      "list price": "price",
      "main category": "category",
      "in stock": "stockQuantity",
      "product code": "sku",
      "main image": "imageUrl",
    },
  },
  odoo: {
    name: "Odoo",
    fingerprints: ["internal reference", "sales price", "product type"],
    mappings: {
      "product name": "name",
      "description": "description",
      "sales price": "price",
      "internal category": "category",
      "quantity on hand": "stockQuantity",
      "internal reference": "sku",
    },
  },
};

function parseCSVLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      values.push(current.trim().replace(/^"|"$/g, ""));
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current.trim().replace(/^"|"$/g, ""));
  return values;
}

function detectPOSSystem(headers: string[]): { systemName: string | null; mappings: Record<string, string> } {
  const lowerHeaders = headers.map((h) => h.toLowerCase().trim());
  for (const [, profile] of Object.entries(POS_PROFILES)) {
    const matches = profile.fingerprints.filter((fp) => lowerHeaders.some((h) => h.includes(fp)));
    if (matches.length >= 2) {
      const resolvedMappings: Record<string, string> = {};
      for (const [csvCol, targetKey] of Object.entries(profile.mappings)) {
        const matchedHeader = lowerHeaders.find((h) => h.includes(csvCol));
        if (matchedHeader) {
          const originalHeader = headers[lowerHeaders.indexOf(matchedHeader)];
          resolvedMappings[originalHeader] = targetKey;
        }
      }
      return { systemName: profile.name, mappings: resolvedMappings };
    }
  }
  return { systemName: null, mappings: {} };
}

function autoGuessMapping(
  headers: string[],
  targetFields: TargetField[]
): Record<string, string> {
  const guesses: Record<string, string> = {};
  for (const header of headers) {
    const lower = header.toLowerCase().trim();
    for (const field of targetFields) {
      const fieldLower = field.key.toLowerCase();
      const fieldLabel = field.label.toLowerCase();
      if (
        lower === fieldLower ||
        lower === fieldLabel ||
        lower.includes(fieldLower) ||
        fieldLower.includes(lower) ||
        lower.includes(fieldLabel) ||
        fieldLabel.includes(lower)
      ) {
        if (!guesses[header]) {
          guesses[header] = field.key;
        }
      }
    }
  }
  return guesses;
}

export function CSVColumnMapper({
  targetFields,
  onImport,
  itemTypeName = "items",
  downloadTemplateFn,
}: CSVColumnMapperProps) {
  const { toast } = useToast();
  const [step, setStep] = useState<"upload" | "map" | "preview" | "result">("upload");
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [detectedPOS, setDetectedPOS] = useState<string | null>(null);
  const [mappedRows, setMappedRows] = useState<MappedRow[]>([]);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const rows = results.data as Record<string, string>[];
          if (rows.length < 1 || !results.meta.fields || results.meta.fields.length === 0) {
            toast({ title: "Invalid CSV", description: "File must have a header row and at least one data row", variant: "destructive" });
            return;
          }

          const headers = results.meta.fields;
          // Ensure every row has all header keys
          const normalizedRows: Record<string, string>[] = rows.map((row) => {
            const normalized: Record<string, string> = {};
            headers.forEach((h) => {
              normalized[h] = row[h] ?? "";
            });
            return normalized;
          });

          setCsvHeaders(headers);
          setCsvRows(normalizedRows);

          const { systemName, mappings: posMappings } = detectPOSSystem(headers);
          const autoMappings = autoGuessMapping(headers, targetFields);
          const finalMappings = { ...autoMappings, ...posMappings };

          setColumnMapping(finalMappings);
          setDetectedPOS(systemName);
          setStep("map");

          toast({
            title: `CSV loaded — ${normalizedRows.length} rows`,
            description: systemName
              ? `Detected ${systemName} export — columns pre-mapped`
              : "Please review the column mapping below",
          });
        },
        error: (error) => {
          toast({ title: "CSV Error", description: error.message, variant: "destructive" });
        },
      });
    },
    [targetFields, toast]
  );

  const applyMapping = useCallback(() => {
    const rows: MappedRow[] = csvRows.map((row, csvIndex) => {
      const mapped: MappedRow = { _valid: true, _errors: [], _original: row, _rowIndex: csvIndex + 2 };
      for (const [csvCol, targetKey] of Object.entries(columnMapping)) {
        if (targetKey && targetKey !== "__skip__") {
          mapped[targetKey] = row[csvCol];
        }
      }

      for (const field of targetFields) {
        if (field.required && (!mapped[field.key] || String(mapped[field.key]).trim() === "")) {
          mapped._valid = false;
          mapped._errors.push(`Missing required field: ${field.label}`);
        }
      }

      if (mapped.price !== undefined) {
        const p = parseFloat(String(mapped.price).replace(/[^0-9.]/g, ""));
        if (isNaN(p) || p < 0) {
          mapped._valid = false;
          mapped._errors.push("Invalid price");
        } else {
          mapped.price = p;
        }
      }

      return mapped;
    });

    setMappedRows(rows);
    setStep("preview");
  }, [csvRows, columnMapping, targetFields]);

  const handleImport = useCallback(async () => {
    const validRows = mappedRows.filter((r) => r._valid);
    const invalidRows = mappedRows.filter((r) => !r._valid);

    if (validRows.length === 0) {
      toast({ title: "No valid rows", description: "Fix errors before importing", variant: "destructive" });
      return;
    }

    setIsImporting(true);
    setImportProgress(0);

    const preValidationSkipped = invalidRows.map((r) => ({
      name: String(r.name || r.sku || "(unnamed)"),
      reason: `Row ${r._rowIndex}: ${(r._errors as string[]).join("; ")}`,
      data: Object.fromEntries(
        Object.entries(r).filter(([k]) => !k.startsWith("_"))
      ),
    }));

    try {
      const result = await onImport(validRows);
      const mergedResult: ImportResult = {
        successCount: result.successCount,
        skippedCount: result.skippedCount + preValidationSkipped.length,
        skippedRows: [...preValidationSkipped, ...(result.skippedRows || [])],
      };
      setImportResult(mergedResult);
      setStep("result");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An error occurred";
      toast({ title: "Import failed", description: message, variant: "destructive" });
    } finally {
      setIsImporting(false);
      setImportProgress(100);
    }
  }, [mappedRows, onImport, toast]);

  const downloadErrorReport = useCallback(() => {
    if (!importResult?.skippedRows.length) return;
    const headers = ["name", "reason", ...Object.keys(importResult.skippedRows[0]?.data || {})];
    const rows = importResult.skippedRows.map((r) => [
      r.name,
      r.reason,
      ...Object.values(r.data || {}).map((v) => String(v ?? "")),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "import-errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  }, [importResult]);

  const reset = () => {
    setStep("upload");
    setCsvHeaders([]);
    setCsvRows([]);
    setColumnMapping({});
    setDetectedPOS(null);
    setMappedRows([]);
    setImportResult(null);
    setIsImporting(false);
    setImportProgress(0);
  };

  if (step === "upload") {
    return (
      <div className="space-y-4">
        {detectedPOS === null && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2 text-sm text-blue-800">
            <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <span>
              Upload a CSV from any POS system (Lightspeed, Square, Shopify, Loyverse, CS-Cart, Odoo) — we'll auto-detect and pre-map your columns.
            </span>
          </div>
        )}
        <div className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
          <input
            type="file"
            id="csv-upload-smart"
            accept=".csv"
            className="hidden"
            onChange={handleFileUpload}
          />
          <label htmlFor="csv-upload-smart" className="cursor-pointer">
            <FileSpreadsheet className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">Upload CSV File</h3>
            <p className="text-muted-foreground mb-4">
              Any CSV format accepted — columns are mapped in the next step
            </p>
            <Button variant="outline" asChild>
              <span>
                <Upload className="h-4 w-4 mr-2" />
                Choose File
              </span>
            </Button>
          </label>
        </div>
        {downloadTemplateFn && (
          <Button variant="ghost" size="sm" onClick={downloadTemplateFn}>
            <Download className="h-4 w-4 mr-2" />
            Download template CSV
          </Button>
        )}
      </div>
    );
  }

  if (step === "map") {
    const usedTargetKeys = Object.values(columnMapping).filter((v) => v && v !== "__skip__");
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Map Your Columns</h3>
            <p className="text-sm text-muted-foreground">{csvRows.length} rows loaded</p>
          </div>
          <Button variant="ghost" size="sm" onClick={reset}>
            <X className="h-4 w-4 mr-1" /> Start over
          </Button>
        </div>

        {detectedPOS && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 flex items-center gap-2 text-sm text-green-800">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
            <span>Looks like a <strong>{detectedPOS}</strong> export — we've pre-mapped your columns. Review and adjust below.</span>
          </div>
        )}

        <div className="border rounded-lg overflow-auto max-h-80">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-1/2">Your Column</TableHead>
                <TableHead className="w-1/2">Maps To (inBonaire field)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {csvHeaders.map((header) => (
                <TableRow key={header}>
                  <TableCell className="font-mono text-sm">{header}</TableCell>
                  <TableCell>
                    <Select
                      value={columnMapping[header] || "__skip__"}
                      onValueChange={(val) =>
                        setColumnMapping((prev) => ({ ...prev, [header]: val }))
                      }
                    >
                      <SelectTrigger className="h-8">
                        <SelectValue placeholder="Skip this column" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__skip__">— Skip —</SelectItem>
                        {targetFields.map((field) => (
                          <SelectItem
                            key={field.key}
                            value={field.key}
                            disabled={
                              usedTargetKeys.includes(field.key) &&
                              columnMapping[header] !== field.key
                            }
                          >
                            {field.label}
                            {field.required && " *"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Required fields:</span>
          {targetFields.filter((f) => f.required).map((f) => (
            <Badge
              key={f.key}
              variant={usedTargetKeys.includes(f.key) ? "default" : "destructive"}
              className="text-xs"
            >
              {f.label}
            </Badge>
          ))}
        </div>

        <Button
          onClick={applyMapping}
          disabled={!targetFields.filter((f) => f.required).every((f) => usedTargetKeys.includes(f.key))}
          className="w-full"
        >
          Preview Import
          <ArrowRight className="h-4 w-4 ml-2" />
        </Button>
      </div>
    );
  }

  if (step === "preview") {
    const validCount = mappedRows.filter((r) => r._valid).length;
    const invalidCount = mappedRows.length - validCount;
    const previewRows = mappedRows.slice(0, 5);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-semibold">Preview Import</h3>
            <p className="text-sm text-muted-foreground">Showing first 5 of {mappedRows.length} rows</p>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setStep("map")}>
            ← Back to mapping
          </Button>
        </div>

        <div className="flex gap-3">
          <Badge variant="outline">{mappedRows.length} total</Badge>
          <Badge variant={validCount > 0 ? "default" : "secondary"}>{validCount} ready</Badge>
          {invalidCount > 0 && <Badge variant="destructive">{invalidCount} with errors</Badge>}
        </div>

        <div className="border rounded-lg overflow-auto max-h-80">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                {targetFields
                  .filter((f) => Object.values(columnMapping).includes(f.key))
                  .map((f) => (
                    <TableHead key={f.key}>{f.label}</TableHead>
                  ))}
                <TableHead>Issues</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {previewRows.map((row, idx) => (
                <TableRow key={idx} className={!row._valid ? "bg-destructive/10" : ""}>
                  <TableCell>
                    {row._valid ? (
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-destructive" />
                    )}
                  </TableCell>
                  {targetFields
                    .filter((f) => Object.values(columnMapping).includes(f.key))
                    .map((f) => (
                      <TableCell key={f.key} className="text-sm max-w-[150px] truncate">
                        {row[f.key] !== undefined ? String(row[f.key]) : "—"}
                      </TableCell>
                    ))}
                  <TableCell className="text-destructive text-xs">
                    {row._errors.join(", ")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {isImporting && (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Importing {validCount} {itemTypeName}…</span>
            </div>
            <Progress value={importProgress} />
          </div>
        )}

        <Button
          onClick={handleImport}
          disabled={isImporting || validCount === 0}
          className="w-full"
        >
          {isImporting ? (
            <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Importing…</>
          ) : (
            <>Import {validCount} {itemTypeName}</>
          )}
        </Button>
      </div>
    );
  }

  if (step === "result" && importResult) {
    const totalSkipped = importResult.skippedRows.length;
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 p-4 bg-green-50 border border-green-200 rounded-lg">
          <CheckCircle2 className="h-8 w-8 text-green-600 flex-shrink-0" />
          <div>
            <p className="font-semibold text-green-800">
              {importResult.successCount} {itemTypeName} imported
              {totalSkipped > 0 && `, ${totalSkipped} skipped`}
            </p>
            {totalSkipped > 0 && (
              <p className="text-sm text-green-700">
                {totalSkipped} rows were skipped due to errors (see report below)
              </p>
            )}
          </div>
        </div>

        {totalSkipped > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Skipped Rows</CardTitle>
              <CardDescription>These rows had errors and were not imported</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-48 overflow-auto">
                {importResult.skippedRows.map((row, idx) => (
                  <div key={idx} className="flex items-center justify-between text-sm p-2 bg-destructive/5 rounded">
                    <span className="font-medium">{row.name || "Unknown"}</span>
                    <span className="text-destructive text-xs">{row.reason}</span>
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" className="mt-3" onClick={downloadErrorReport}>
                <Download className="h-4 w-4 mr-2" />
                Download Error Report
              </Button>
            </CardContent>
          </Card>
        )}

        <Button variant="outline" onClick={reset} className="w-full">
          Import Another File
        </Button>
      </div>
    );
  }

  return null;
}
