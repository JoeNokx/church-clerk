import { twMerge } from "tailwind-merge";
import { fieldBase } from "../Input/Input.jsx";

const selectSize = "h-[44px] md:h-12 lg:h-11 pr-9";

function Select({ children, className = "", ...props }) {
  return (
    <select className={twMerge(fieldBase, selectSize, className)} {...props}>
      {children}
    </select>
  );
}

export default Select;
