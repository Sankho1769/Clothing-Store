"use client";

import React from "react";
import { X } from "lucide-react";

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  department: "women" | "men" | "kids";
}

export function SizeGuideModal({ isOpen, onClose, department }: SizeGuideModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-xl shadow-elevated border border-neutral-300 p-6 sm:p-8">
        <div className="flex items-center justify-between pb-4 border-b border-brand-border mb-6">
          <div>
            <h3 className="font-serif text-lg font-bold text-brand-black">International Size Guide</h3>
            <p className="text-xs text-brand-muted">Precision conversion matrix for {department.toUpperCase()} garments.</p>
          </div>
          <button onClick={onClose} className="text-neutral-400 hover:text-black hit-slop p-1" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {department === "women" && (
          <table className="w-full text-xs text-left divide-y divide-brand-border">
            <thead>
              <tr className="text-brand-muted font-bold tracking-wider">
                <th className="py-2">INTL</th>
                <th className="py-2">US</th>
                <th className="py-2">UK</th>
                <th className="py-2">EU</th>
                <th className="py-2">BUST (CM)</th>
                <th className="py-2">WAIST (CM)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border text-brand-black font-medium">
              <tr><td className="py-2.5 font-bold">XS</td><td>0-2</td><td>6</td><td>34</td><td>82-85</td><td>63-66</td></tr>
              <tr><td className="py-2.5 font-bold">S</td><td>4-6</td><td>8-10</td><td>36-38</td><td>86-89</td><td>67-71</td></tr>
              <tr><td className="py-2.5 font-bold">M</td><td>8-10</td><td>12-14</td><td>40-42</td><td>90-95</td><td>72-77</td></tr>
              <tr><td className="py-2.5 font-bold">L</td><td>12-14</td><td>16</td><td>44</td><td>96-102</td><td>78-85</td></tr>
              <tr><td className="py-2.5 font-bold">XL</td><td>16</td><td>18</td><td>46</td><td>103-110</td><td>86-93</td></tr>
            </tbody>
          </table>
        )}

        {department === "men" && (
          <table className="w-full text-xs text-left divide-y divide-brand-border">
            <thead>
              <tr className="text-brand-muted font-bold tracking-wider">
                <th className="py-2">CHEST</th>
                <th className="py-2">US / UK</th>
                <th className="py-2">EU</th>
                <th className="py-2">CHEST (CM)</th>
                <th className="py-2">WAIST (INCH)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border text-brand-black font-medium">
              <tr><td className="py-2.5 font-bold">S</td><td>38R</td><td>48</td><td>96-99</td><td>30-31</td></tr>
              <tr><td className="py-2.5 font-bold">M</td><td>40R</td><td>50</td><td>100-104</td><td>32-33</td></tr>
              <tr><td className="py-2.5 font-bold">L</td><td>42R</td><td>52</td><td>105-109</td><td>34-35</td></tr>
              <tr><td className="py-2.5 font-bold">XL</td><td>44R</td><td>54</td><td>110-115</td><td>36-38</td></tr>
            </tbody>
          </table>
        )}

        {department === "kids" && (
          <table className="w-full text-xs text-left divide-y divide-brand-border">
            <thead>
              <tr className="text-brand-muted font-bold tracking-wider">
                <th className="py-2">AGE</th>
                <th className="py-2">HEIGHT (CM)</th>
                <th className="py-2">CHEST (CM)</th>
                <th className="py-2">WEIGHT (KG)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border text-brand-black font-medium">
              <tr><td className="py-2.5 font-bold">2Y</td><td>86-92</td><td>51-53</td><td>11-14</td></tr>
              <tr><td className="py-2.5 font-bold">4Y</td><td>98-104</td><td>55-57</td><td>15-18</td></tr>
              <tr><td className="py-2.5 font-bold">6Y</td><td>110-116</td><td>59-61</td><td>19-23</td></tr>
              <tr><td className="py-2.5 font-bold">8Y</td><td>122-128</td><td>63-66</td><td>24-28</td></tr>
            </tbody>
          </table>
        )}

        <div className="mt-6 pt-4 border-t border-brand-border text-[11px] text-neutral-500 flex justify-between items-center">
          <span>Complimentary tailored sizing support via 24/7 client concierge.</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-brand-black text-white text-xs font-bold uppercase tracking-wider hover:bg-brand-pink"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
}
