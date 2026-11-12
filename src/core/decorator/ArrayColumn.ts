import 'reflect-metadata';

export const selectMetadataKey = Symbol('select');

export function Select(options: any): PropertyDecorator {
  return Reflect.metadata(selectMetadataKey, options);
}

export function getSelectMetadata(target: any, propertyKey: string) {
  return Reflect.getMetadata(selectMetadataKey, target, propertyKey);
}
