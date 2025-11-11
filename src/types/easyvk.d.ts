declare module "easyvk" {
  interface EasyVKOptions {
    token?: string;
    username?: string;
    password?: string;
    reauth?: boolean;
    save_session?: boolean;
    session_file?: string;
    api_v?: string;
    userAgent?: string;
  }

  interface VKResponse {
    count: number;
    items: any[];
  }

  interface VKInstance {
    call(method: string, params?: any): Promise<any>;
    session: any;
  }

  function EasyVK(options: EasyVKOptions): Promise<VKInstance>;
  export = EasyVK;
}
