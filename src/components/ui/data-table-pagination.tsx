"use client";

import {
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface DataTablePaginationProps {
    pageIndex: number;
    pageCount: number;
    pageSize: number;
    setPageSize: (size: number) => void;
    setPageIndex: (index: number) => void;
    previousPage: () => void;
    nextPage: () => void;
    canPreviousPage: boolean;
    canNextPage: boolean;
    totalRows: number;
}

export function DataTablePagination({
    pageIndex,
    pageCount,
    pageSize,
    setPageSize,
    setPageIndex,
    previousPage,
    nextPage,
    canPreviousPage,
    canNextPage,
    totalRows,
}: DataTablePaginationProps) {
  
  const rowsPerPageOptions = [5, 10, 20, 50];

  const handlePageSizeChange = (value: string) => {
    setPageSize(Number(value));
    setPageIndex(0);
  };

  return (
    <div className="flex items-center justify-between px-2 pt-4 border-t mt-auto">
      <div className="flex-1 text-sm text-muted-foreground">
        {totalRows} filas en total.
      </div>
      <div className="flex items-center space-x-6 lg:space-x-8">
        <div className="flex items-center space-x-2">
          <p className="text-sm font-medium">Filas por página</p>
          <Select
            value={`${pageSize}`}
            onValueChange={handlePageSizeChange}
          >
            <SelectTrigger className="h-8 w-[80px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {rowsPerPageOptions.map((size) => (
                <SelectItem key={size} value={`${size}`}>
                  {size}
                </SelectItem>
              ))}
               <SelectItem value="-1">Todos</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex w-[100px] items-center justify-center text-sm font-medium">
          Página {pageCount > 0 ? pageIndex + 1 : 0} de {pageCount}
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={previousPage}
            disabled={!canPreviousPage}
          >
            <span className="sr-only">Ir a página anterior</span>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            className="h-8 w-8 p-0"
            onClick={nextPage}
            disabled={!canNextPage}
          >
            <span className="sr-only">Ir a página siguiente</span>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
