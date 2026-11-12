import { CallHandler, ExecutionContext, mixin, NestInterceptor, Type } from '@nestjs/common';
import e, { Request, Response } from 'express';
import * as multiparty from 'multiparty';
import { Observable } from 'rxjs';
import formidable from 'formidable';

interface Options {
  encoding?: string;
  maxFieldsSize?: number;
  maxFields?: number;
  maxFilesSize?: number;
  autoFields?: boolean;
  autoFiles?: boolean;
  uploadDir?: string;
}

export function FormidableInterceptor(
  fieldName: string,
  maxCount?: number,
  localOptions?: Options
): Type<NestInterceptor> {
  class MixinInterceptor implements NestInterceptor {
    protected form: any;

    constructor() {
      this.form = new formidable.IncomingForm({
        encoding: 'utf-8',
        maxFields: 1000,
        maxFieldsSize: 2 * 1024 * 1024,
        // hash: true,
        // keepExtensions: true,
        // multiples: true
        ...(localOptions || {})
      });
    }

    async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
      const ctx = context.switchToHttp();
      const req = ctx.getRequest<Request>();

      await new Promise<void>((resolve, reject) => {
        let files: any[] = [];

        this.form.on('field', (name, value) => {
          req.body[name] = value;
        });

        this.form.onPart = (part: any) => {
          const { originalFilename, mimetype, lastModified, name } = part;

          if (originalFilename === '' || !mimetype) {
            this.form._handlePart(part);
          } else if (fieldName === name) {
            const file = {
              fieldName: name,
              originalname: originalFilename,
              mimetype: mimetype,
              lastModified,
              // size: byteCount,
              // buffer: Buffer.concat(chunks)
              chunks: []
            };

            part.on('data', (buffer) => {
              file.chunks.push(buffer);
            });

            files.push(file);
          }
        };

        this.form.on('error', reject);
        this.form.once('end', () => {
          files = files.map(({ chunks, ...file }) => ({
            ...file,
            buffer: Buffer.concat(chunks)
          }));
          if (files.length > 1) {
            req.files = files;
          } else if (files.length === 1) {
            req.file = files[0];
          }
          resolve(null);
        });
        this.form.parse(req);
      });
      return next.handle();
    }
  }
  const Interceptor = mixin(MixinInterceptor);
  return Interceptor;
}
