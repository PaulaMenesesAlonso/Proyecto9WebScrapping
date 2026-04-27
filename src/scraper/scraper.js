const puppeteer = require('puppeteer')
const fs = require('fs')

const BASE_URL = 'https://books.toscrape.com/'
const OUTPUT_FILE = './products.json'

const closeModalsIfAny = async (page) => {
  try {
    const selectors = [
      '.close',
      '.btn-close',
      '[aria-label="Close"]',
      '[aria-label="cerrar"]',
      '#close',
      '.modal .close',
      '.popup .close',
      '.newsletter-popup .close',
      '.cookie-banner button',
      '.cookies button'
    ]

    for (const selector of selectors) {
      const button = await page.$(selector)

      if (button) {
        await button.click()
        console.log(`Modal cerrado con el selector: ${selector}`)
        await new Promise((resolve) => setTimeout(resolve, 500))
      }
    }
  } catch (error) {
    console.log('No había modales que cerrar o no se pudieron cerrar')
  }
}

const getProductsFromPage = async (page) => {
  await page.waitForSelector('.product_pod')

  const products = await page.$$eval('.product_pod', (cards) => {
    return cards.map((card) => {
      const name =
        card.querySelector('h3 a')?.getAttribute('title')?.trim() ||
        'Sin nombre'

      const price =
        card.querySelector('.price_color')?.textContent?.trim() || 'Sin precio'

      let image =
        card.querySelector('.image_container img')?.getAttribute('src') || ''

      if (!image.startsWith('http')) {
        image = new URL(image, 'https://books.toscrape.com/').href
      }

      return { name, price, image }
    })
  })

  return products
}

const goToNextPage = async (page) => {
  const nextButton = await page.$('.next a')

  if (!nextButton) {
    return false
  }

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2' }),
    nextButton.click()
  ])

  return true
}

const scraper = async () => {
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null
  })

  const page = await browser.newPage()
  const allProducts = []

  let currentPage = 1
  let hasNextPage = true

  try {
    console.log('Iniciando scraping...')
    console.log(`Abriendo la web: ${BASE_URL}`)

    await page.goto(BASE_URL, {
      waitUntil: 'networkidle2'
    })

    while (hasNextPage) {
      console.log(`\nScrapeando página ${currentPage}...`)

      await closeModalsIfAny(page)

      const products = await getProductsFromPage(page)
      allProducts.push(...products)

      console.log(
        `Productos encontrados en la página ${currentPage}: ${products.length}`
      )
      console.log(`Total acumulado: ${allProducts.length}`)

      hasNextPage = await goToNextPage(page)

      if (hasNextPage) {
        currentPage++
      }
    }

    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(allProducts, null, 2), 'utf-8')

    console.log('\nScraping terminado correctamente')
    console.log(`Total de productos guardados: ${allProducts.length}`)
    console.log(`Archivo generado: ${OUTPUT_FILE}`)
  } catch (error) {
    console.error('Error en el scraping:', error)
  } finally {
    await browser.close()
    console.log('Navegador cerrado')
  }
}

module.exports = scraper
