const THEME_KEY = 'vzm-studios-theme';
const TMDB_API_KEY_STORAGE_KEY = 'tmdb-api-key';
const DEFAULT_TMDB_API_KEY = '7a055236c3d20dd3f3986d7bebbcb27e';
const TMDB_SEARCH_API_URL = 'https://api.themoviedb.org/3/search/movie';
const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p/w500';
const SHARED_TRAILER_URL = 'https://youtu.be/tdKdozGeIeE?si=wTW6rRKLtlvXmwZb';
const SHARED_TRAILER_EMBED_URL = 'https://www.youtube.com/embed/tdKdozGeIeE?autoplay=1&mute=1&rel=0';

function svgToDataUrl(svg) {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

let posterHydrationPromise;

function getTmdbApiKey() {
  const configuredKey = window.TMDB_API_KEY || localStorage.getItem(TMDB_API_KEY_STORAGE_KEY) || DEFAULT_TMDB_API_KEY;
  return configuredKey.trim();
}

function persistTmdbApiKey() {
  const apiKey = getTmdbApiKey();

  if (apiKey && localStorage.getItem(TMDB_API_KEY_STORAGE_KEY) !== apiKey) {
    localStorage.setItem(TMDB_API_KEY_STORAGE_KEY, apiKey);
  }
}

function buildTmdbPosterUrl(posterPath) {
  if (!posterPath) {
    return '';
  }

  return `${TMDB_IMAGE_BASE_URL}${posterPath}`;
}

function normalizeMovieTitle(title) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function scoreMovieMatch(movie, candidate) {
  const normalizedTitle = normalizeMovieTitle(movie.title);
  const normalizedCandidateTitle = normalizeMovieTitle(candidate.title || '');
  const titleScore = normalizedCandidateTitle === normalizedTitle
    ? 3
    : normalizedCandidateTitle.includes(normalizedTitle) || normalizedTitle.includes(normalizedCandidateTitle)
      ? 1
      : 0;
  const yearScore = String(candidate.release_date || '').startsWith(String(movie.year)) ? 2 : 0;

  return titleScore + yearScore;
}

async function fetchTmdbPosterUrl(movie, apiKey) {
  const params = new URLSearchParams({
    api_key: apiKey,
    query: movie.title,
    include_adult: 'false',
    year: String(movie.year)
  });

  const response = await fetch(`${TMDB_SEARCH_API_URL}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`TMDB poster lookup failed with status ${response.status}`);
  }

  const data = await response.json();
  const candidates = Array.isArray(data.results) ? data.results : [];
  const bestMatch = candidates
    .map((candidate) => ({ candidate, score: scoreMovieMatch(movie, candidate) }))
    .filter((entry) => entry.score > 0 && entry.candidate.poster_path)
    .sort((left, right) => right.score - left.score)[0];

  return bestMatch ? buildTmdbPosterUrl(bestMatch.candidate.poster_path) : movie.posterUrl;
}

function hydrateMoviePosters() {
  if (posterHydrationPromise) {
    return posterHydrationPromise;
  }

  const apiKey = getTmdbApiKey();
  if (!apiKey) {
    posterHydrationPromise = Promise.resolve(movies);
    return posterHydrationPromise;
  }

  posterHydrationPromise = Promise.all(
    movies.map(async (movie) => {
      try {
        const posterUrl = await fetchTmdbPosterUrl(movie, apiKey);
        if (posterUrl) {
          movie.posterUrl = posterUrl;
        }
      } catch (error) {
        console.warn(`Unable to refresh poster for ${movie.title}.`, error);
      }

      return movie;
    })
  );

  return posterHydrationPromise;
}

const PLATFORM_LOGOS = {
  netflix: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#121212"/><stop offset="1" stop-color="#000"/></linearGradient></defs><rect width="320" height="320" rx="32" fill="url(#bg)"/><path d="M100 56h36l84 208h-36L100 56z" fill="#b1060f"/><path d="M100 56h36v208h-36V56z" fill="#e50914"/><path d="M184 56h36v208h-36V56z" fill="#7f0008"/><path d="M136 56h28l56 146h-28L136 56z" fill="#ff3b30" opacity=".7"/></svg>'),
  primeVideo: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><linearGradient id="bg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#08113a"/><stop offset="1" stop-color="#16a6e2"/></linearGradient></defs><rect width="320" height="320" rx="40" fill="url(#bg)"/><text x="160" y="128" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="72" font-weight="700" fill="#fff">prime</text><text x="160" y="204" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="72" font-weight="700" fill="#fff">video</text><path d="M84 236c40 24 108 26 164-6" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path d="M228 219l26 11-16 24" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
  disneyHotstar: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" rx="36" fill="#05070d"/><path d="M82 100c26-34 70-50 132-46 24 1 44 6 58 14" fill="none" stroke="#13c6f3" stroke-width="8" stroke-linecap="round" opacity=".9"/><text x="160" y="132" text-anchor="middle" font-family="Brush Script MT,Segoe Script,cursive" font-size="62" font-weight="700" fill="#fff">Disney+</text><text x="160" y="214" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="74" font-weight="700" fill="#fff">hotstar</text></svg>'),
  zee5: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f1d2b"/><stop offset="1" stop-color="#0b0b10"/></linearGradient></defs><rect width="320" height="320" rx="36" fill="url(#bg)"/><circle cx="160" cy="160" r="96" fill="none" stroke="#fff" stroke-width="4" opacity=".18"/><circle cx="160" cy="160" r="90" fill="none" stroke="#6ee7ff" stroke-width="5"/><circle cx="160" cy="160" r="82" fill="none" stroke="#9b5cff" stroke-width="5"/><circle cx="160" cy="160" r="74" fill="none" stroke="#ff4f8b" stroke-width="5"/><text x="160" y="186" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-size="118" font-style="italic" fill="#fff">Z5</text></svg>'),
  aha: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" rx="36" fill="#ff6a2f"/><text x="160" y="196" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="122" font-weight="700" fill="#fff">aha</text><path d="M170 78l16 22 20-26" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>'),
  mxPlayer: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b95ff"/><stop offset="1" stop-color="#3567d6"/></linearGradient></defs><rect width="320" height="320" rx="36" fill="url(#bg)"/><circle cx="82" cy="160" r="50" fill="#fff"/><path d="M68 133l40 27-40 27z" fill="#4b7cf0"/><text x="198" y="178" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="44" font-weight="500" fill="#fff">MX Player</text></svg>'),
  jioCinema: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect width="320" height="320" rx="36" fill="#080808"/><circle cx="160" cy="120" r="68" fill="#ff1493"/><rect x="118" y="95" width="84" height="54" rx="10" fill="#fff"/><path d="M148 108l30 14-30 14z" fill="#ff1493"/><path d="M124 86h20l8 14h-20zM168 86h20l8 14h-20z" fill="#fff"/><text x="160" y="242" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="42" font-weight="700" fill="#fff">Jio Cinema</text></svg>'),
  sunNxt: svgToDataUrl('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f66c8a"/><stop offset="1" stop-color="#d4143f"/></linearGradient></defs><rect width="320" height="320" rx="36" fill="url(#bg)"/><text x="160" y="136" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="64" font-weight="800" fill="#fff">SUN</text><text x="160" y="220" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="94" font-weight="800" fill="#fff">NXT</text><circle cx="188" cy="205" r="16" fill="#ffbf2f"/><path d="M182 196l14 9-14 9z" fill="#fff"/></svg>')
};

const platforms = [
  {
    name: 'Netflix',
    logo: 'N',
    imageUrl: PLATFORM_LOGOS.netflix,
    description: 'Unlimited movies, TV shows, and more. Watch anywhere, anytime.',
    color: '#E50914'
  },
  {
    name: 'Amazon Prime Video',
    logo: 'P',
    imageUrl: PLATFORM_LOGOS.primeVideo,
    description: 'Prime Video offers a vast library of movies, series, and originals.',
    color: '#00A8E1'
  },
  {
    name: 'Disney+ Hotstar',
    logo: 'D',
    imageUrl: PLATFORM_LOGOS.disneyHotstar,
    description: 'Disney+ Hotstar brings Disney, Pixar, Marvel, Star Wars, and live events together.',
    color: '#FFC700'
  },
  {
    name: 'ZEE5',
    logo: 'Z',
    imageUrl: PLATFORM_LOGOS.zee5,
    description: 'ZEE5 features Indian originals, movies, and regional entertainment.',
    color: '#8B5CF6'
  },
  {
    name: 'Aha',
    logo: 'A',
    imageUrl: PLATFORM_LOGOS.aha,
    description: 'Aha focuses on Telugu entertainment with movies, web series, and originals.',
    color: '#10B981'
  },
  {
    name: 'MX Player',
    logo: 'M',
    imageUrl: PLATFORM_LOGOS.mxPlayer,
    description: 'MX Player offers free streaming with movies, TV shows, and live content.',
    color: '#F97316'
  },
  {
    name: 'JioCinema',
    logo: 'J',
    imageUrl: PLATFORM_LOGOS.jioCinema,
    description: 'JioCinema provides Bollywood movies, regional content, and sports entertainment.',
    color: '#3B82F6'
  },
  {
    name: 'Sun NXT',
    logo: 'S',
    imageUrl: PLATFORM_LOGOS.sunNxt,
    description: 'Sun NXT streams Tamil movies, series, and content from the Sun network.',
    color: '#EF4444'
  }
];

const movies = [
  {
    title: 'Avengers: Endgame',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2019,
    rating: 8.4,
    genre: 'Action',
    synopsis: 'After the devastating events of Infinity War, the Avengers assemble once more to restore balance to the universe.'
  },
  {
    title: 'Joker',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2019,
    rating: 8.5,
    genre: 'Crime',
    synopsis: 'A failed comedian slowly descends into madness and becomes the infamous Joker in Gotham City.'
  },
  {
    title: 'Parasite',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Korean',
    category: 'Top Rated',
    year: 2019,
    rating: 8.5,
    genre: 'Thriller',
    synopsis: 'A poor family schemes to become employed by a wealthy household and infiltrates their lives.'
  },
  {
    title: 'The Dark Knight',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Top Rated',
    year: 2008,
    rating: 9.0,
    genre: 'Action',
    synopsis: 'Batman faces the Joker, a criminal mastermind who seeks to plunge Gotham into anarchy.'
  },
  {
    title: 'Inception',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/9gk7adHYeDvHkCSEqAvQNLV5Uge.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2010,
    rating: 8.8,
    genre: 'Sci-Fi',
    synopsis: 'A thief infiltrates dreams to plant an idea instead of stealing one.'
  },
  {
    title: 'Interstellar',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2014,
    rating: 8.6,
    genre: 'Sci-Fi',
    synopsis: 'A team travels through a wormhole in space to find a new home for humanity.'
  },
  {
    title: 'The Shawshank Redemption',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/q6y0Go1tsGEsmtFryDOJo3dEmqu.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Top Rated',
    year: 1994,
    rating: 9.3,
    genre: 'Drama',
    synopsis: 'Two prisoners bond and find redemption during years behind bars.'
  },
  {
    title: 'Pulp Fiction',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/d5iIlFn5s0ImszYzBPb8JPIfbXD.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 1994,
    rating: 8.9,
    genre: 'Crime',
    synopsis: 'Interlinked stories of crime and redemption in Los Angeles.'
  },
  {
    title: 'Forrest Gump',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/arw2vcBveWOVZr6pxd9XTd1TdQa.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 1994,
    rating: 8.8,
    genre: 'Drama',
    synopsis: 'A simple man influences historic moments while chasing his childhood love.'
  },
  {
    title: 'The Matrix',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 1999,
    rating: 8.7,
    genre: 'Sci-Fi',
    synopsis: 'A hacker discovers reality is a simulation and joins a rebellion.'
  },
  {
    title: 'RRR',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/wE0I6efAW4cDDmZQWtwZMOW44EJ.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Telugu',
    category: 'Trending',
    year: 2022,
    rating: 7.8,
    genre: 'Action',
    synopsis: 'Two revolutionaries fight for freedom in a fictionalized version of 1920s India.'
  },
  {
    title: 'Baahubali: The Beginning',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/9BAjt8nSSms62uOVYn1t3C3dVto.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Telugu',
    category: 'Popular',
    year: 2015,
    rating: 8.0,
    genre: 'Action',
    synopsis: 'A young man discovers his royal heritage and fights for his throne.'
  },
  {
    title: 'KGF: Chapter 1',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/ltHlJwvxKv7d0ooCiKSAvfwV9tX.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Kannada',
    category: 'Trending',
    year: 2018,
    rating: 8.2,
    genre: 'Action',
    synopsis: 'A rebel rises in the criminal underworld of the Kolar Gold Fields.'
  },
  {
    title: 'Pushpa: The Rise',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/34KAMhwocXa0n9PfKwid0g6S0wO.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Telugu',
    category: 'Popular',
    year: 2021,
    rating: 7.6,
    genre: 'Action',
    synopsis: 'A coolie becomes a feared smuggler in the sandalwood trade.'
  },
  {
    title: 'Master',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/1AImzN0XRHwSYbKN9M5MHY0NZqi.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Tamil',
    category: 'Trending',
    year: 2021,
    rating: 7.1,
    genre: 'Action',
    synopsis: 'An alcoholic professor clashes with a violent criminal influencing juveniles.'
  },
  {
    title: 'Vikram',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/okNgwtxIWzGsNlR3GsOS0i0Qgbn.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Tamil',
    category: 'Popular',
    year: 2022,
    rating: 8.4,
    genre: 'Action',
    synopsis: 'A special investigator is drawn into a dangerous conspiracy and serial killings.'
  },
  {
    title: 'Kabir Singh',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/z4V2a4W1NpDmgGDUsrDOsho9c7V.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Hindi',
    category: 'Trending',
    year: 2019,
    rating: 7.1,
    genre: 'Drama',
    synopsis: 'A surgeon spirals into self-destruction after losing the woman he loves.'
  },
  {
    title: 'Brahmastra: Part One - Shiva',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/rMm94JsRfcOPiPVsqJZEw3TTRmV.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Hindi',
    category: 'Popular',
    year: 2022,
    rating: 5.6,
    genre: 'Fantasy',
    synopsis: 'A young man learns his destiny is tied to an ancient weapon of immense power.'
  },
  {
    title: 'Avatar',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/gKY6q7SjCkAU6FqvqWybDYgUKIF.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2009,
    rating: 8.0,
    genre: 'Sci-Fi',
    synopsis: 'A paraplegic Marine falls in love while exploring an alien world on an indigenous moon.'
  },
  {
    title: 'Titanic',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/7b1G5uPiwFzxMbkXtxDVNUzH5GR.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Top Rated',
    year: 1997,
    rating: 7.9,
    genre: 'Romance',
    synopsis: 'Two passengers from different social classes fall in love aboard the ill-fated RMS Titanic.'
  },
  {
    title: 'Gladiator',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/pB8BM7pdSp6B6Ih7QZ4DrQ3PChA.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2000,
    rating: 8.5,
    genre: 'Action',
    synopsis: 'A Roman general seeks revenge after being betrayed and enslaved.'
  },
  {
    title: 'The Avengers',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/cezWGaG33gou0nYzVcGJN50QoRc.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2012,
    rating: 8.0,
    genre: 'Action',
    synopsis: 'Earths mightiest heroes must come together to stop an alien invasion.'
  },
  {
    title: 'Guardians of the Galaxy',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/r7vmZjiyZikl7weDto3PH4FpCqD.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2014,
    rating: 8.0,
    genre: 'Action',
    synopsis: 'A ragtag group of misfits must stop an intergalactic villain.'
  },
  {
    title: 'Dune',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/VqwzBeIlU1CLqksx4iNuhHo0T5O.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2021,
    rating: 8.0,
    genre: 'Sci-Fi',
    synopsis: 'A young man travels to a dangerous planet to secure a valuable resource.'
  },
  {
    title: 'Spider-Man: No Way Home',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/1g0dhYtq4Cmn1auyTS63wSrxcfl.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2021,
    rating: 8.2,
    genre: 'Action',
    synopsis: 'Spider-Man faces enemies from other dimensions after losing his secret identity.'
  },
  {
    title: 'Doctor Strange',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/ngBkBDfsn9dMmLkV4VGALzhBuQ2.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2016,
    rating: 7.5,
    genre: 'Sci-Fi',
    synopsis: 'A neurosurgeon learns magic to fight supernatural threats.'
  },
  {
    title: 'Black Panther',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/uxzzxijgPIY7pNMV5i8tQz6c76O.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2018,
    rating: 7.3,
    genre: 'Action',
    synopsis: 'A new king must defend his hidden African nation from enemies.'
  },
  {
    title: 'Thor: Ragnarok',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/aPLvjSv1w2kEL0T3kKNpfqMPNPT.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2017,
    rating: 7.9,
    genre: 'Action',
    synopsis: 'Thor must stop Ragnarok and defeat the goddess of death.'
  },
  {
    title: 'Ant-Man',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/rQRnQfUl3kfp78nCWq8Ks04vnq1.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2015,
    rating: 7.3,
    genre: 'Action',
    synopsis: 'A convict gains the power to shrink and takes on an impossible heist.'
  },
  {
    title: 'Captain America: Civil War',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/aml0G5UYJxhKwx9P0iU4p4SVDYA.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2016,
    rating: 7.8,
    genre: 'Action',
    synopsis: 'The Avengers are torn apart by conflicting ideologies.'
  },
  {
    title: 'Iron Man',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/78lPtwv72eTNqFW9COBYI0dWDJa.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Trending',
    year: 2008,
    rating: 7.6,
    genre: 'Action',
    synopsis: 'A genius billionaire creates a technological suit of armor to save the world.'
  },
  {
    title: 'The Incredible Hulk',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/xMAqMn4m6sCCHhFuAGNLZcuEPG3.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2008,
    rating: 6.6,
    genre: 'Action',
    synopsis: 'A scientist transforms into a green monster when angry.'
  },
  {
    title: 'Eternals',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/lFByFSLV5WDJEv3KabbdAF959F2.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'English',
    category: 'Popular',
    year: 2021,
    rating: 5.8,
    genre: 'Action',
    synopsis: 'Ancient immortals emerge from hiding to protect Earth from their evil counterparts.'
  },
  {
    title: 'Shershaah',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/zGvFnwoXJKrYnKhoVPytqkqCJ8V.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Hindi',
    category: 'Trending',
    year: 2021,
    rating: 8.2,
    genre: 'Drama',
    synopsis: 'The biopic of Indian soldier Vikram Batra and his sacrifice during the Kargil War.'
  },
  {
    title: 'Drishyam',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/gIClWRv5OSe8rl5Koi0AeUcCZ9Z.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Hindi',
    category: 'Popular',
    year: 2015,
    rating: 8.5,
    genre: 'Thriller',
    synopsis: 'A man uses his filmmaking knowledge to protect his family from the law.'
  },
  {
    title: 'Article 15',
    posterUrl: 'https://media.themoviedb.org/t/p/w500/egknEWNt2B0slG2OC0gSpLZdVHj.jpg',
    videoUrl: SHARED_TRAILER_URL,
    language: 'Hindi',
    category: 'Top Rated',
    year: 2019,
    rating: 8.3,
    genre: 'Crime',
    synopsis: 'A cop fights against a brutal crime affecting marginalized communities.'
  }
];

function loadMovies() {
  return movies;
}

function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}

function setTheme(mode) {
  const isLight = mode === 'light';
  const themeToggle = document.getElementById('themeToggle');

  document.documentElement.classList.toggle('light-theme', isLight);

  if (themeToggle) {
    themeToggle.textContent = isLight ? 'Dark' : 'Light';
    themeToggle.setAttribute('aria-pressed', String(isLight));
  }

  localStorage.setItem(THEME_KEY, mode);
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
  setTheme(savedTheme);

  const themeToggle = document.getElementById('themeToggle');
  if (!themeToggle) {
    return;
  }

  themeToggle.addEventListener('click', () => {
    const nextTheme = document.documentElement.classList.contains('light-theme') ? 'dark' : 'light';
    setTheme(nextTheme);
  });
}

function createPlatformCard(platform, openPlatformModal) {
  const card = document.createElement('div');
  card.className = 'platform-card glass-card';
  card.innerHTML = `
    <div class="logo-placeholder" style="background: linear-gradient(135deg, ${platform.color}, ${platform.color}80);">
      ${platform.imageUrl ? `<img src="${platform.imageUrl}" alt="${platform.name} logo">` : `<span>${platform.logo}</span>`}
    </div>
    <h3 class="platform-name">${platform.name}</h3>
    <button class="primary-btn" type="button">Explore</button>
  `;

  card.addEventListener('click', () => openPlatformModal(platform));
  return card;
}

function createMovieCard(movie, index) {
  const card = document.createElement('a');
  card.className = 'movie-card movie-link';
  card.href = `movie.html?id=${index}`;
  card.title = `Open ${movie.title} details`;
  card.innerHTML = `
    <img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${movie.posterUrl}" alt="${movie.title} poster">
    <div class="movie-card-overlay">
      <span class="play-badge">Play</span>
      <span>Watch Trailer</span>
    </div>
    <div class="movie-info">
      <h3 class="movie-title">${movie.title}</h3>
      <div class="movie-meta">
        <span class="movie-pill">${movie.language}</span>
        <span class="movie-pill">${movie.year}</span>
      </div>
    </div>
  `;
  return card;
}

function createMoreMovieCard(movie, index) {
  const card = document.createElement('a');
  card.className = 'more-movie-card movie-link';
  card.href = `movie.html?id=${index}`;
  card.title = `Open ${movie.title} details`;
  card.innerHTML = `
    <img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${movie.posterUrl}" alt="${movie.title} poster">
    <div class="more-movie-info">
      <h3>${movie.title}</h3>
      <div class="movie-meta">
        <span class="movie-pill">${movie.language}</span>
        <span class="movie-pill">${movie.year}</span>
        <span class="movie-pill">${movie.rating}/10</span>
      </div>
      <p>${movie.synopsis}</p>
    </div>
  `;
  return card;
}

function createAdsMovieCard(movie, index) {
  const card = document.createElement('a');
  card.className = 'ads-movie-card movie-link';
  card.href = `movie.html?id=${index}`;
  card.title = `Open ${movie.title} details`;
  card.innerHTML = `
    <img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${movie.posterUrl}" alt="${movie.title} poster">
    <div class="ads-movie-info">
      <h4>${movie.title}</h4>
      <div class="ads-movie-meta">
        <span class="ads-movie-pill">${movie.language}</span>
        <span class="ads-movie-pill">${movie.year}</span>
        <span class="ads-movie-pill">${movie.rating}/10</span>
      </div>
    </div>
  `;
  return card;
}

function initHomePage() {
  const searchInput = document.getElementById('searchInput');
  const platformsGrid = document.getElementById('platformsGrid');
  const moviesSlider = document.getElementById('moviesSlider');
  const moreMoviesList = document.getElementById('moreMoviesList');
  const platformModal = document.getElementById('platformModal');
  const closePlatformModal = document.getElementById('closePlatformModal');
  const platformTitle = document.getElementById('platformTitle');
  const platformSubtitle = document.getElementById('platformSubtitle');
  const platformLogoLarge = document.getElementById('platformLogoLarge');
  const platformDescription = document.getElementById('platformDescription');
  const subscribeBtn = document.getElementById('subscribeBtn');
  const floatingAds = document.getElementById('floatingAds');
  const closeAds = document.getElementById('closeAds');
  const adsMoviesGrid = document.getElementById('adsMoviesGrid');
  const splashScreen = document.getElementById('splashScreen');
  const appShell = document.querySelector('.app-shell');

  if (!searchInput || !platformsGrid || !moviesSlider || !moreMoviesList) {
    return;
  }

  function unlockBody() {
    document.body.style.overflow = '';
  }

  function lockBody() {
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modal) {
    modal.classList.add('hidden');
    unlockBody();
  }

  function openPlatformModal(platform) {
    platformTitle.textContent = platform.name;
    platformSubtitle.textContent = 'Streaming Platform';
    platformLogoLarge.style.background = `linear-gradient(135deg, ${platform.color}, ${platform.color}80)`;
    platformLogoLarge.innerHTML = platform.imageUrl
      ? `<img src="${platform.imageUrl}" alt="${platform.name} logo">`
      : `<span>${platform.logo}</span>`;
    platformDescription.textContent = platform.description;
    subscribeBtn.style.background = platform.color;
    platformModal.classList.remove('hidden');
    lockBody();
  }

  function renderPlatforms() {
    const query = searchInput.value.trim().toLowerCase();
    const filteredPlatforms = platforms.filter((platform) =>
      platform.name.toLowerCase().includes(query)
    );

    platformsGrid.innerHTML = '';

    if (!filteredPlatforms.length) {
      platformsGrid.innerHTML = '<p class="no-results">No platforms match your search.</p>';
      return;
    }

    filteredPlatforms.forEach((platform) => {
      platformsGrid.appendChild(createPlatformCard(platform, openPlatformModal));
    });
  }

  function renderMovies() {
    const allMovies = loadMovies();
    const sliderMovies = allMovies.slice(0, 20);
    const listMovies = allMovies.slice(20);

    moviesSlider.innerHTML = '';
    moreMoviesList.innerHTML = '';

    sliderMovies.forEach((movie, index) => {
      moviesSlider.appendChild(createMovieCard(movie, index));
    });

    listMovies.forEach((movie, index) => {
      moreMoviesList.appendChild(createMoreMovieCard(movie, index + sliderMovies.length));
    });
  }

  function showFloatingAds() {
    const selectedMovies = [...loadMovies()]
      .sort(() => Math.random() - 0.5)
      .slice(0, 4);

    adsMoviesGrid.innerHTML = '';
    selectedMovies.forEach((movie) => {
      const originalIndex = movies.findIndex((item) => item.title === movie.title);
      adsMoviesGrid.appendChild(createAdsMovieCard(movie, originalIndex));
    });

    floatingAds.classList.remove('hidden');
    lockBody();
  }

  async function startHomePage() {
    await hydrateMoviePosters();
    renderPlatforms();
    renderMovies();
    window.setTimeout(showFloatingAds, 5000);
  }

  searchInput.addEventListener('input', renderPlatforms);

  closePlatformModal.addEventListener('click', () => closeModal(platformModal));
  platformModal.addEventListener('click', (event) => {
    if (event.target === platformModal || event.target.classList.contains('modal-backdrop')) {
      closeModal(platformModal);
    }
  });

  closeAds.addEventListener('click', () => closeModal(floatingAds));
  floatingAds.addEventListener('click', (event) => {
    if (event.target === floatingAds || event.target.classList.contains('modal-backdrop')) {
      closeModal(floatingAds);
    }
  });

  subscribeBtn.addEventListener('click', () => {
    alert('Subscription feature coming soon.');
  });

  window.addEventListener('load', async () => {
    if (!splashScreen || !appShell) {
      await startHomePage();
      return;
    }

    window.setTimeout(() => {
      splashScreen.classList.add('hidden');
      appShell.classList.add('visible');
      startHomePage();
    }, 3000);
  });
}

function initMoviePage() {
  const movieTitle = document.getElementById('movieTitle');
  const movieTagline = document.getElementById('movieTagline');
  const moviePoster = document.getElementById('moviePoster');
  const movieYear = document.getElementById('movieYear');
  const movieGenre = document.getElementById('movieGenre');
  const movieLanguage = document.getElementById('movieLanguage');
  const movieRating = document.getElementById('movieRating');
  const movieSynopsis = document.getElementById('movieSynopsis');
  const embeddedTrailer = document.getElementById('embeddedTrailer');
  const videoStatus = document.getElementById('videoStatus');
  const openTrailerBtn = document.getElementById('openTrailerBtn');
  const muteButton = document.getElementById('muteButton');
  const detailsContent = document.getElementById('detailsContent');

  if (!movieTitle || !embeddedTrailer || !muteButton) {
    return;
  }

  function updateMuteButton() {
    muteButton.textContent = 'Open on YouTube';
  }

  function showError(message) {
    movieTitle.textContent = 'Movie not found';
    movieTagline.textContent = message;
    detailsContent.innerHTML = `<p class="no-results">${message}</p>`;
  }

  muteButton.addEventListener('click', () => {
    window.open(SHARED_TRAILER_URL, '_blank', 'noopener,noreferrer');
  });

  const id = Number.parseInt(getQueryParam('id') || '', 10);
  const allMovies = loadMovies();

  if (Number.isNaN(id) || id < 0 || id >= allMovies.length) {
    showError('Select a valid movie from the home page to view the trailer.');
    return;
  }

  async function renderMovieDetails() {
    await hydrateMoviePosters();

    const movie = allMovies[id];
    movieTitle.textContent = movie.title;
    movieTagline.textContent = `${movie.genre} | ${movie.category}`;
    moviePoster.src = movie.posterUrl;
    moviePoster.alt = `${movie.title} poster`;
    movieYear.textContent = String(movie.year);
    movieGenre.textContent = movie.genre;
    movieLanguage.textContent = movie.language;
    movieRating.textContent = `${movie.rating}/10`;
    movieSynopsis.textContent = movie.synopsis;
    moviePoster.loading = 'lazy';
    moviePoster.decoding = 'async';
    moviePoster.referrerPolicy = 'no-referrer';
    embeddedTrailer.src = SHARED_TRAILER_EMBED_URL;
    videoStatus.textContent = 'Playing now';
    updateMuteButton();
    openTrailerBtn.href = movie.videoUrl;
    openTrailerBtn.textContent = 'Open in new tab';
  }

  renderMovieDetails();
}

initTheme();
persistTmdbApiKey();
initHomePage();
initMoviePage();
