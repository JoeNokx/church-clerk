import { twMerge } from "tailwind-merge";

export const fieldBase =
  "w-full rounded-[10px] md:rounded-lg border border-gray-200 bg-white px-3 md:px-4 lg:px-3 text-sm text-gray-700 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed";

const inputSize = "h-[44px] md:h-12 lg:h-11";

function Input({ className = "", type = "text", ...props }) {
  return (
    <input
      type={type}
      className={twMerge(fieldBase, inputSize, className)}
      {...props}
    />
  );
}

export default Input;
