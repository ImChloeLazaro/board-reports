"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";

import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";

export function DataTable({ columns, data, getRowId, onSelectedRowsChange, enableRowSelection = true, rowSelection: externalRowSelection, meta }) {
  const [internalRowSelection, setInternalRowSelection] = useState({});
  const rowSelection = externalRowSelection ?? internalRowSelection;
  const setRowSelection = externalRowSelection ? onSelectedRowsChange ?? (() => {}) : setInternalRowSelection;
  const prevDataRef = useRef(data);

  useEffect(() => {
    if (prevDataRef.current !== data) {
      const setter = externalRowSelection ? onSelectedRowsChange ?? (() => {}) : setInternalRowSelection;
      setter({});
      prevDataRef.current = data;
    }
  }, [data, externalRowSelection, onSelectedRowsChange]);

  const selectionColumn = {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected()
            ? true
            : table.getIsSomePageRowsSelected()
              ? "indeterminate"
              : false
        }
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value) => row.toggleSelected(!!value)}
      />
    ),
    enableSorting: false,
    enableHiding: false,
    meta: { className: "w-10 text-center", cellClassName: "text-center" },
  };

  const allColumns = enableRowSelection ? [selectionColumn, ...columns] : columns;

  const table = useReactTable({
    data,
    columns: allColumns,
    getCoreRowModel: getCoreRowModel(),
    state: enableRowSelection ? { rowSelection } : undefined,
    enableRowSelection,
    onRowSelectionChange: enableRowSelection
      ? (updaterOrValue) => {
          const next =
            typeof updaterOrValue === "function"
              ? updaterOrValue(rowSelection)
              : updaterOrValue;
          setRowSelection(next);
          onSelectedRowsChange?.(next);
        }
      : undefined,
    getRowId,
    meta,
  });

  if (!data?.length) return null;

  return (
    <Table>
      <TableHeader>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header) => (
              <TableHead key={header.id} className={header.column.columnDef.meta?.className || ""}>
                {header.isPlaceholder
                  ? null
                  : flexRender(
                      header.column.columnDef.header,
                      header.getContext()
                    )}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow key={row.id} data-selected={row.getIsSelected() || undefined}>
            {row.getVisibleCells().map((cell) => (
              <TableCell key={cell.id} className={cell.column.columnDef.meta?.cellClassName || ""}>
                {flexRender(cell.column.columnDef.cell, cell.getContext())}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
