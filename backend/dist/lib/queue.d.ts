import { Queue } from 'bullmq';
export declare const ingestionQueue: Queue<any, any, string, any, any, string>;
export interface IngestionJobData {
    sourceId: string;
    brainId: string;
    type: 'PDF' | 'TEXT' | 'YOUTUBE';
    filePath?: string;
    content?: string;
    youtubeUrl?: string;
}
//# sourceMappingURL=queue.d.ts.map