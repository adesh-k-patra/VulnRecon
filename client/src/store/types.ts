/* eslint-disable @typescript-eslint/no-explicit-any */
export type CommonData = {
    data: any[]
    summary?: any[]
    detailed?: any[]
    timestamp: string
}

export type Domain = {
    scanEngine: string
    id: number;
    domainid: string;
    domain: string;
    nuclei: CommonData[];
    httpx: CommonData[];
    findomain: CommonData[];
    subfinder: CommonData[];
    screenshots: CommonData[];
    zap: CommonData[];
    whois: any[];
    severity?: any;
    status: string;
    step: number;
    type: string;
    initiated: string;
    completed: string;
    datetime: string;
}

export const VULNERABILITIES_TYPES = {
    "critical": 1, 
    "high": 2,
    "medium": 3,
    "low": 4,
    "info": 5,
    "informational": 5,
}


export const regex1 = /^\[([^\]]+)\]\s+\[([^\]]+)\]\s+\[([^\]]+)\]\s+(https?:\/\/[^\s]+)/;  // URL case
export const regex2 = /^\[([^\]]+)\]\s+\[([^\]]+)\]\s+\[([^\]]+)\]\s+([^\s]+)\s+\["([^"]+)"\]$/;  // Case with quoted values
export const regex3 = /^\[([^\]]+)\]\s+\[([^\]]+)\]\s+\[([^\]]+)\]\s+([^\s]+)$/;  // Case without quoted values
export const regex4 = /^\[([^\]]+)\]\s+\[([^\]]+)\]\s+\[([^\]]+)\]\s+([^\s]+)\s+\[(.*)\]$/;  // Handle nested or complex quoted lists