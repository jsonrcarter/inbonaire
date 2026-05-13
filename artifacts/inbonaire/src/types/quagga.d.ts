declare module 'quagga' {
  interface QuaggaJSResultObject {
    codeResult: {
      code: string;
      format: string;
    };
  }

  interface QuaggaJSConfiguration {
    inputStream?: {
      name?: string;
      type?: string;
      target?: HTMLElement | null;
      constraints?: {
        width?: number;
        height?: number;
        facingMode?: string;
      };
    };
    decoder?: {
      readers?: string[];
    };
  }

  function init(config: QuaggaJSConfiguration, callback: (err: Error | null) => void): void;
  function start(): void;
  function stop(): void;
  function onDetected(callback: (result: QuaggaJSResultObject) => void): void;

  export {
    init,
    start,
    stop,
    onDetected
  };
}