import { twMerge } from "tailwind-merge";

/**
 * Standard data table. Mobile-safe by default: the wrapper scrolls
 * horizontally on small screens instead of shrinking columns.
 *
 *   <Table>
 *     <THead>
 *       <Th sticky>Name</Th>
 *       <Th>Status</Th>
 *       <Th className="text-right">Amount</Th>
 *     </THead>
 *     <TBody>
 *       {rows.map((r) => (
 *         <Tr key={r.id} onClick={() => open(r)}>
 *           <Td sticky>{r.name}</Td>
 *           <Td>{r.status}</Td>
 *           <Td className="text-right">{r.amount}</Td>
 *         </Tr>
 *       ))}
 *     </TBody>
 *   </Table>
 *
 * Use `sticky` on the first Th/Td of a row to pin that column while scrolling.
 */

function Table({ children, className = "", wrapClassName = "", ...props }) {
  return (
    <div className={twMerge("overflow-x-auto overscroll-x-contain", wrapClassName)}>
      <table className={twMerge("min-w-full", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

function THead({ children, className = "", rowClassName = "" }) {
  return (
    <thead className={twMerge("bg-slate-100", className)}>
      <tr className={twMerge("text-left font-semibold text-gray-500 text-xs", rowClassName)}>
        {children}
      </tr>
    </thead>
  );
}

function Th({ children, className = "", sticky = false, ...props }) {
  return (
    <th
      className={twMerge(
        "whitespace-nowrap px-4 md:px-6 max-md:px-4 py-2",
        sticky && "sticky left-0 z-20 bg-slate-100",
        className
      )}
      {...props}
    >
      {children}
    </th>
  );
}

function TBody({ children, className = "", ...props }) {
  return (
    <tbody className={twMerge("divide-y divide-gray-200", className)} {...props}>
      {children}
    </tbody>
  );
}

function Tr({ children, className = "", onClick, ...props }) {
  return (
    <tr
      onClick={onClick}
      className={twMerge(
        "text-sm text-gray-700 max-md:text-xs",
        onClick && "cursor-pointer hover:bg-gray-50",
        className
      )}
      {...props}
    >
      {children}
    </tr>
  );
}

function Td({ children, className = "", sticky = false, ...props }) {
  return (
    <td
      className={twMerge(
        "whitespace-nowrap px-4 md:px-6 max-md:px-4 py-1.5",
        sticky && "sticky left-0 z-10 bg-white",
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}

Table.Head = THead;
Table.Th = Th;
Table.Body = TBody;
Table.Tr = Tr;
Table.Td = Td;

export { THead, Th, TBody, Tr, Td };
export default Table;
