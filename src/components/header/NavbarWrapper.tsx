"use client";

import React, { useState } from "react";
import { Navbar } from "./Navbar";
import { CommandMenu } from "@/components/ui/CommandMenu";

export function NavbarWrapper() {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <Navbar onOpenSearch={() => setSearchOpen(true)} />
      <CommandMenu isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
