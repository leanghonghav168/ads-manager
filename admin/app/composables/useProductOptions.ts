export interface MasterOptionItem {
  id: number
  name: string
  option_id: number
}

export interface MasterOption {
  id: number
  name: string
  product_items: MasterOptionItem[]
}

export function useProductOptions() {
  const optionsList = useState<MasterOption[]>('product_options_catalog', () => [
    {
      id: 101,
      name: 'Size',
      product_items: [
        { id: 1001, name: 'Small', option_id: 101 },
        { id: 1002, name: 'Medium', option_id: 101 },
        { id: 1003, name: 'Large', option_id: 101 },
        { id: 1004, name: 'EU 41', option_id: 101 },
        { id: 1005, name: 'EU 42', option_id: 101 },
      ],
    },
    {
      id: 102,
      name: 'Color',
      product_items: [
        { id: 1006, name: 'Red', option_id: 102 },
        { id: 1007, name: 'Matte Black', option_id: 102 },
        { id: 1008, name: 'Silver Frost', option_id: 102 },
        { id: 1009, name: 'Warm White', option_id: 102 },
      ],
    },
    {
      id: 103,
      name: 'Edition',
      product_items: [
        { id: 1010, name: 'Standard', option_id: 103 },
        { id: 1011, name: 'Pro', option_id: 103 },
      ],
    },
    {
      id: 104,
      name: 'Switch',
      product_items: [
        { id: 1012, name: 'Tactile Brown', option_id: 104 },
        { id: 1013, name: 'Linear Red', option_id: 104 },
      ],
    },
  ])

  function findOptionByName(name: string): MasterOption | undefined {
    const target = name.trim().toLowerCase()
    if (!target) return undefined
    return optionsList.value.find((opt) => opt.name.toLowerCase() === target)
  }

  function fetchOptionVariants(optionName: string): MasterOptionItem[] {
    return findOptionByName(optionName)?.product_items ?? []
  }

  return {
    optionsList,
    findOptionByName,
    fetchOptionVariants,
  }
}
