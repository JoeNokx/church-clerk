import { twMerge } from "tailwind-merge";
import { fieldBase } from "../Input/Input.jsx";

function Textarea({ className = "", rows = 3, ...props }) {
  return (
    <textarea
      rows={rows}
      className={twMerge(fieldBase, "py-2.5", className)}
      {...props}
    />
  );
}

export default Textarea;
