import { CallHandler, ExecutionContext, mixin, NestInterceptor, Type } from '@nestjs/common';
import { Request, Response } from 'express';
import * as multiparty from 'multiparty';
import { Observable } from 'rxjs';

interface Options {
  encoding?: string;
  maxFieldsSize?: number;
  maxFields?: number;
  maxFilesSize?: number;
  autoFields?: boolean;
  autoFiles?: boolean;
  uploadDir?: string;
}

export function MultipartyInterceptor(
  fieldName: string,
  maxCount?: number,
  localOptions?: Options
): Type<NestInterceptor> {
  class MixinInterceptor implements NestInterceptor {
    protected multiparty: any;

    constructor() {
      this.multiparty = new multiparty.Form({
        maxFieldsSize: 10 * 1024 * 1024,
        ...(localOptions || {})
      });
    }

    async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
      const ctx = context.switchToHttp();
      const req = ctx.getRequest<Request>();
      const res = ctx.getResponse<Response>();

      await new Promise<void>((resolve, reject) => {
        const form = new multiparty.Form({
          maxFieldsSize: 10 * 1024 * 1024
        });

        form.on('part', async (part) => {
          const { name, lastModified, filename, headers, byteCount } = part;
          if (part.filename === undefined) {
            const chunks = [];
            for await (const chunk of part) {
              chunks.push(chunk);
            }
            req.body[name] = Buffer.concat(chunks).toString();
            part.resume();
          }

          if (part.filename !== undefined) {
            if (fieldName === part.name) {
              if (!req.files) {
                req.files = [];
              }
              const chunks = [];
              for await (const chunk of part) {
                chunks.push(chunk);
              }

              const file = {
                fieldName,
                originalname: filename,
                mimetype: headers['content-type'],
                lastModified,
                size: byteCount,
                buffer: Buffer.concat(chunks)
              };

              (<any>req.files).push(file);
            }
            part.resume();
            // 保存文件
            // part.pipe(fse.createWriteStream(filePath));
          }

          part.on('error', reject);
        });

        form.on('error', reject);
        form.on('close', () => resolve(null));
        form.parse(req);
      });
      return next.handle();
    }
  }
  const Interceptor = mixin(MixinInterceptor);
  return Interceptor;
}
