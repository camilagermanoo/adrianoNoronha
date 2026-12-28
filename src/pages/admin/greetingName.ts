const DEFAULT_NAME = 'Adriano'

export function greetingName(metadata: Record<string, unknown> | undefined) {
  const value = ['display_name', 'full_name', 'name']
    .map((key) => metadata?.[key])
    .find((item): item is string => typeof item === 'string' && item.trim().length > 0)
  return value ? value.trim().split(/\s+/)[0] : DEFAULT_NAME
}
