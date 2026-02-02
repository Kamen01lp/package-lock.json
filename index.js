const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const parser = async (browser, url, pageNumber) => {
    const page = await browser.newPage();
    try {
        await page.goto(url, {
            waitUntil: 'networkidle2',
            timeout: 30000
        });

        await new Promise(resolve => setTimeout(resolve, 3000)); 

        const moviesCardList = await page.evaluate(() => {
            console.log('Начало парсинга...');
            const moviesCard = document.querySelectorAll('.styles_root__dtojy');
            const movies = [];

            moviesCard.forEach(card => {
                try {
                    const titleElement = card.querySelector('.styles_activeMovieTittle__d3sVG').innerText;
                    const ratingPositon = card.querySelector('.styles_position__nfMVF').innerText;
                    const rating = card.querySelector('.styles_srRoot__YkuJf').innerText
                    const linkEl = card.querySelector('.styles_poster__u9xhS')
                    let link = null
                    if (linkEl){
                        const href = linkEl.getAttribute('href')
                        link = href ? `https://www.kinopoisk.ru${href}` : 'No link :('
                    }
                    const date_time = card.querySelector('.desktop-list-main-info_secondaryText__gwhDJ').innerText
                    const countReviews = card.querySelector('.styles_srRoot__YkuJf').innerText
                    const description = card.querySelector('.desktop-list-main-info_truncatedText__DAuwA').innerText
                    movies.push(
                        { 
                            title: titleElement,
                            ratingPositon: ratingPositon,
                            rating:rating,
                            linkMovies:link,
                            date_time:date_time,
                            countReviews:countReviews,
                            description:description
                         }
                    );
          
                } catch(e) {
                    console.log(`Error card - ${e.message}`);
                }
            });
            
            console.log(`Всего найдено фильмов: ${movies.length}`);
            return movies; 
        });
        
        await page.close();
        return { result: moviesCardList , hasMore: true}; 
    }
    catch(e) {
        await page.close();
        console.log(`Error - ${e.message}`);
        return { result: [] , hasMore: false};
    }
};

(async () => {
    const browser = await puppeteer.launch({ 
        headless: false,//True если не нужно открывать GUI браузера , но иногда браузер может просить капчу 
        args: [
            '--no-sandbox', 
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled', 
            '--window-size=1920,1080'
        ]
    });
    
    const allMovies = [];
    let pageNumber = 1;
    let hasMorePages = true;
    const maxPages = 10;
    try {
        while (hasMorePages && pageNumber <= maxPages){
            const url = `https://www.kinopoisk.ru/lists/movies/top250/?page=${pageNumber}`;

            const data = await parser(browser, url);

            if (data.result.length === 0 || !data.hasMore){
                console.log(`🏁 На странице ${pageNumber} нет данных. Парсинг завершен.`);
                hasMorePages = false
                break
            }
            allMovies.push(...data.result)

            await new Promise(resolve => setTimeout(resolve, 1000));
            
            pageNumber++;
        }
        const result = {
            name: "Result parser",
            total_pages: pageNumber - 1,
            total_movies: allMovies.length,
            result_movies: allMovies
        };
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const jsonFilename = `movies_all_pages_${timestamp}.json`;
        
        await fs.writeFile(jsonFilename, JSON.stringify(result, null, 2), 'utf-8');
    } catch(e) {
        console.log(`Ошибка в основном потоке: ${e.message}`);
    } finally {
        await browser.close();
        console.log('\n🔚 Браузер закрыт');
    }
})();