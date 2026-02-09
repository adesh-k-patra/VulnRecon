import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface ScanProgressItem {
    progress: number;
    status: string;
    timestamp: string;
    name: string;
}

interface Vulnerability {
    id: string;
    title: string;
    severity: string;
    description: string;
    url: string;
    timestamp: string;
    aiAnalysis?: string;
}

interface DataState {
    scanProgress: ScanProgressItem[];
    vulnerabilities: Vulnerability[];
    // Add other state properties as needed
}

const initialState: DataState = {
    scanProgress: [],
    vulnerabilities: [],
};

const dataSlice = createSlice({
    name: 'data',
    initialState,
    reducers: {
        setScanProgress: (state, action: PayloadAction<ScanProgressItem[]>) => {
            state.scanProgress = action.payload;
        },
        setVulnerabilities: (state, action: PayloadAction<Vulnerability[]>) => {
            state.vulnerabilities = action.payload;
        },
    },
});

export const { setScanProgress, setVulnerabilities } = dataSlice.actions;
export default dataSlice.reducer; 