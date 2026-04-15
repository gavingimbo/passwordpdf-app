declare module "@jspawn/qpdf-wasm" {
  type QpdfModule = {
    FS: {
      readFile(path: string): Uint8Array;
      writeFile(path: string, data: Uint8Array): void;
    };
    callMain(args: string[]): void;
  };

  type CreateQpdfModule = (options?: {
    locateFile?: (file: string) => string;
    noExitRuntime?: boolean;
    print?: (text: string) => void;
    printErr?: (text: string) => void;
  }) => Promise<QpdfModule>;

  const createQpdfModule: CreateQpdfModule;
  export default createQpdfModule;
}
