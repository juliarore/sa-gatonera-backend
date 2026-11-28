import { ValidateIf } from 'class-validator';

export function WhenPresent(): PropertyDecorator {
  return ValidateIf((_object, value) => value !== undefined);
}
