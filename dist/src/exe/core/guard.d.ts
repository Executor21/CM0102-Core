declare const _exports: {
    owned: typeof owned;
    foreign: typeof foreign;
    ORIG: Map<any, any>;
    EXE_SIZE: number;
    nickRefs: typeof nickRefs;
};
export = _exports;
declare function owned(buf: any): Map<any, any>;
declare function nickRefs(buf: any, own: any): any;
declare function foreign(prev: any, next: any, own?: Map<any, any>): number[];
