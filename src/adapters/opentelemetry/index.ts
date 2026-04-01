import { Resource } from '@opentelemetry/resources'

export function resourceFromAttributes(attributes: Record<string, string | number | boolean>): Resource {
  return new Resource(attributes as Record<string, string>)
}

export { Resource } from '@opentelemetry/resources'
