/** Saves CSV text as a file on the user's computer. The BOM makes Excel read it as UTF-8. */
export function saveCsv(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Released a little later: some browsers start reading the file only after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
