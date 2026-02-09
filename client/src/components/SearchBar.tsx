import { Search } from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { setScanProgress } from "@/store/dataSlice";
import { useSelector, useDispatch } from "react-redux";
import { apiClient } from "@/lib/axiosClients";
import { AxiosError } from "axios";
import { RootState } from "@/store/store";
import { toast } from "sonner";

import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogCancel,
    AlertDialogAction,
} from "@/components/ui/alert-dialog";

import {
    Drawer,
    DrawerContent,
    DrawerFooter,
    DrawerTitle,
    DrawerDescription,
} from "@/components/ui/drawer";
//import { scanDescriptions } from "@/features/easm/data/searchData";
//import { ScanControls } from "@/features/easm/components/ScanControls";

interface DomainCheck {
    url: string;
    alive: boolean;
}

 //const methods = [
 //"EASM SCAN",
 //"DAST SCAN"
 //];

 export const SearchBar = () => {

    const dispatch = useDispatch();
    const [selectedMethod] = useState("EASM SCAN"); 
    const [domains, setDomains] = useState<DomainCheck[]>([]);
    const [ openDrawer, setOpenDrawer ] = useState(false);
  
    const [domainInput, setDomainInput] = useState("");
    const [showSubdomainAlert, setShowSubdomainAlert] = useState(false);
    const [rootDomain, setRootDomain] = useState("");
    const [activeDomain, setActiveDomain] = useState<string | null>(null);
    const [scanStatus, setScanStatus] = useState<string | null>(null);

    // Load active scan state from localStorage on component mount
    useEffect(() => {
        const savedDomain = localStorage.getItem('activeScanDomain');
        const savedStatus = localStorage.getItem('activeScanStatus');
        if (savedDomain && savedStatus && savedStatus !== 'COMPLETED' && savedStatus !== 'CANCELLED') {
            setActiveDomain(savedDomain);
            setScanStatus(savedStatus);
        }
    }, []);

    // Save scan state to localStorage whenever it changes
    useEffect(() => {
        if (activeDomain) {
            localStorage.setItem('activeScanDomain', activeDomain);
        } else {
            localStorage.removeItem('activeScanDomain');
        }
    }, [activeDomain]);

    useEffect(() => {
        if (scanStatus) {
            localStorage.setItem('activeScanStatus', scanStatus);
        } else {
            localStorage.removeItem('activeScanStatus');
        }
    }, [scanStatus]);

    const sanitizeDomain = (value: string) => {
        return value.replace(/^https?:\/\//i, ""); // remove http:// or https://
    };

    const extractRootDomain = (domain: string): string => {
        // Remove any protocol and www
        const cleanDomain = domain.replace(/^(https?:\/\/)?(www\.)?/i, "");
        
        // Split by dots and get the last two parts
        const parts = cleanDomain.split(".");
        if (parts.length <= 2) return cleanDomain;
        
        // Handle special cases like .co.uk, .com.au, etc.
        const tld = parts[parts.length - 1];
        const sld = parts[parts.length - 2];
        const specialTlds = ["co", "com", "org", "net", "edu", "gov"];
        
        if (specialTlds.includes(sld)) {
            return parts.slice(-3).join(".");
        }
        
        return parts.slice(-2).join(".");
    };

    const { scanProgress } = useSelector((state: RootState) => state.data);

    // const checkDomain = async (url: string) => {
    //     const controller = new AbortController();
    //     const timeout = setTimeout(() => controller.abort(), 1000); // 1-second timeout
    
    //     return fetch(url, { mode: 'no-cors', signal: controller.signal })
    //         .then(() => ({ url, alive: true }))
    //         .catch(() => ({ url, alive: false }))
    //         .finally(() => clearTimeout(timeout));
    // };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const trimDomain = domainInput.trim();
        if (!trimDomain) {
            alert("Please enter a domain");     
            return;
        }   
        if (trimDomain.length > 100) {
            alert("Domain name is too long");
            return;
        }
      
        if (!/^[a-zA-Z0-9-_.]+(\.[a-zA-Z]{2,})+$/.test(trimDomain)) {
            alert("Please enter a valid domain");
            return;
        }
        if (trimDomain.startsWith("http://") || trimDomain.startsWith("https://")) {
            alert("Please enter a domain without http:// or https://");
            return;
        }

        const formData = new FormData(e.currentTarget);
        const domain = formData.get("domain") as string;
        const extractedRootDomain = extractRootDomain(domain);

        // If the input domain is not the root domain, show confirmation dialog
        if (domain !== extractedRootDomain) {
            setRootDomain(extractedRootDomain);
            setShowSubdomainAlert(true);
            return;
        }

        handleDomainClick(domain);
    };

    const handleDomainClick = async (domain: string) => {
        if (!domain) {
            alert("Please enter a domain");
            return;
        }
        try {
            // Create a temporary domain entry
            const tempDomain = {
                domainid: `temp-${Date.now()}`,
                domain: domain,
                type: "EASM",
                status: "In Progress",
                step: 1,
                severity: "info",
                findomain: [],
                nuclei: [],
                scanEngine: "EASM"
            };

            // Set active domain for scan controls
            setActiveDomain(domain);
            setScanStatus("STARTED");

            // Dispatch event with the temporary domain
            const event = new CustomEvent("new-scan-started", {
                detail: { domain: tempDomain }
            });
            window.dispatchEvent(event);

            // Show toast notification
            toast.success(`Scan initiated for ${domain}`, {
                duration: 3000,
                position: "bottom-right",
                style: {
                    background: "#22c55e",
                    color: "white",
                    border: "none"
                }
            });
    
            await apiClient.post(`/easm/active-scan?domain=${domain}&timeout=${60}`);
            
            // After API call, trigger a refresh to get the real data
            window.dispatchEvent(new Event("refresh-scan-history"));
            
        } catch (error: unknown) {
            if (error instanceof AxiosError) {
                console.error("Error initiating scan:", error.message);
                toast.error("Failed to start scan");
                setActiveDomain(null);
                setScanStatus(null);
            } else {
                console.error("Error initiating scan:", String(error));
                toast.error("Failed to start scan");
                setActiveDomain(null);
                setScanStatus(null);
            }
        }
    };

    const handleStatusChange = (status: string) => {
        setScanStatus(status);
        if (status === "COMPLETED" || status === "CANCELLED") {
            setActiveDomain(null);
            localStorage.removeItem('activeScanDomain');
            localStorage.removeItem('activeScanStatus');
            // Show completion toast
            toast.success(`Scan ${status.toLowerCase()} for ${activeDomain}`, {
                duration: 3000,
                position: "bottom-right",
            });
        }
    };

    return (
        <div className="space-y-4">
            <form className="flex gap-4 items-center" onSubmit={handleSubmit}>
                <div className="flex flex-row relative w-full gap-x-2">
                    <div className="border flex items-center px-4 gap-2 rounded-md">
                        <span className="w-20 text-nowrap text-sm">{selectedMethod}</span>
                        
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="size-4 cursor-pointer" onClick={() => setOpenDrawer(true)}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 5.25h.008v.008H12v-.008Z" />
                        </svg>
                    </div>

                    <div className="relative w-96">
                        <input
                            type="text"
                            placeholder="google.com"
                            className="w-full border px-4 py-2 pr-10 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                            name="domain"
                            value={domainInput}
                            onChange={(e) => setDomainInput(sanitizeDomain(e.target.value))}
                            // pattern="^[a-zA-Z0-9-_.]+(\.[a-zA-Z]{2,})+$"
                            pattern="^[a-zA-Z0-9-_.]+(?:\\.[a-zA-Z]{2,})+$"
                            title="Enter a valid domain like example.com"
                            onFocus={() => setDomainInput("")}
                            onBlur={() => setDomainInput(sanitizeDomain(domainInput))}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {                
                                    handleSubmit(e as unknown as React.FormEvent<HTMLFormElement>);
                                }
                            }}
                            autoComplete="off"
                            autoCorrect="off"
                            autoCapitalize="none"
                        />
                        <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500 cursor-pointer" />
                    </div>

                    <Button className="bg-blue-600 hover:bg-blue-700 rounded-none ml-4">
                        Submit
                    </Button>
                </div>

            </form>
{/* add pause,resume,cancel button here */}
            {activeDomain && (
                <div className="mt-4 p-4 border rounded-md bg-cyan-50">
                    <div className="flex justify-between items-center">
                        <div>
                            <h3 className="text-sm font-medium">Active Scan</h3>
                            <p className="text-sm text-gray-500">{activeDomain}</p>
                            {scanStatus && (
                                <p className="text-xs text-gray-500 mt-1">
                                    Status: {scanStatus}
                                </p>
                            )}
                        </div>
                        {/* <ScanControls 
                            domain={activeDomain} 
                            onStatusChange={handleStatusChange}
                        /> */}
                    </div>
                </div>
            )}

            <AlertDialog open={showSubdomainAlert} onOpenChange={setShowSubdomainAlert}>
                <AlertDialogContent className="max-w-xs p-4">
                    <AlertDialogHeader className="space-y-1">
                        <AlertDialogTitle className="text-base">Only Root Domains Allowed</AlertDialogTitle>
                        <AlertDialogDescription className="text-xs space-y-1">
                            You've entered a subdomain. Would you like to scan the root domain instead?
                            <div className="pt-0.5">
                                <div><strong>Input:</strong> {domainInput}</div>
                                <div><strong>Root Domain:</strong> {rootDomain}</div>
                            </div>
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="mt-1">
                        <AlertDialogCancel className="text-xs px-2 py-1 h-7">Cancel</AlertDialogCancel>
                        <AlertDialogAction 
                            onClick={() => {
                                setShowSubdomainAlert(false);
                                handleDomainClick(rootDomain);
                            }}
                            className="text-xs px-2 py-1 h-7"
                        >
                            Continue with Root Domain
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={domains.length > 0} onOpenChange={() => setDomains([])}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Select domain what you want to scan.</AlertDialogTitle>

                        <div className="flex flex-col gap-1 pl-2">
                            {
                                domains.filter(d => d.alive).map((d, index) => (
                                    <div key={ index } className="flex gap-2 items-center">
                                        <span className="text-lg underline cursor-pointer" onClick={() => {
                                            handleDomainClick(d.url)
                                            setDomains([])
                                        }}>{d.url}</span>
                                    </div>
                                ))
                            }
                        </div>

                    </AlertDialogHeader>
                </AlertDialogContent>
            </AlertDialog>

            <Drawer open={openDrawer} onOpenChange={setOpenDrawer}>
                <DrawerContent className="h-full w-1/3 ml-auto" >
                    <DrawerTitle className="text-2xl px-6 pb-4 border-b-2 text-center mt-8">Vulnerability Scan</DrawerTitle>
                    <DrawerDescription>
                        <div className="px-6 text-base mt-12">
                            {/* {scanDescriptions[selectedMethod]} */}
                        </div>
                    </DrawerDescription>
                    <DrawerFooter>
                        <Button color="" onClick={() => setOpenDrawer(false)}>Close</Button>
                    </DrawerFooter>
                </DrawerContent>
            </Drawer>
        </div>
    );
 };