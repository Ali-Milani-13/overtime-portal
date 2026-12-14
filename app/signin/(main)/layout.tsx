import type { ReactNode } from "react";

type LayoutProps = { children: ReactNode };

const Layout = ({ children }: LayoutProps) => {
  return (
    <div>
      <div className="flex flex-row justify-center items-center pt-10">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#1f4e79] text-2xl font-bold text-white">
          M
        </span>
      </div>
      {children}
    </div>
  );
};

export default Layout;
