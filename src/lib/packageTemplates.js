import { uid } from './utils';

// Edit these descriptions to maintain your company's standard itineraries.
// Rates and service pax are deliberately blank; staff enter them manually.
const DUBAI = {
  4: ['Arrival in Dubai – airport pickup and hotel transfer', 'Dubai city tour and Burj Khalifa', 'Desert safari with BBQ dinner', 'Dhow cruise dinner and leisure time', 'Hotel checkout and airport departure transfer'],
  5: ['Arrival in Dubai – airport pickup and hotel transfer', 'Dubai city tour and Burj Khalifa', 'Desert safari with BBQ dinner', 'Abu Dhabi city tour', 'Dhow cruise dinner and leisure time', 'Hotel checkout and airport departure transfer'],
  6: ['Arrival in Dubai – airport pickup and hotel transfer', 'Dubai city tour and Burj Khalifa', 'Desert safari with BBQ dinner', 'Abu Dhabi city tour', 'Dubai Frame and leisure time', 'Dhow cruise dinner and shopping', 'Hotel checkout and airport departure transfer'],
};
const BALI = {
  4: ['Arrival in Bali – airport pickup and hotel transfer', 'Ubud sightseeing', 'Kintamani sightseeing', 'South Bali sightseeing and leisure time', 'Hotel checkout and airport departure transfer'],
  5: ['Arrival in Bali – airport pickup and hotel transfer', 'Ubud sightseeing', 'Kintamani sightseeing', 'South Bali sightseeing', 'Leisure day – optional activities', 'Hotel checkout and airport departure transfer'],
  6: ['Arrival in Bali – airport pickup and hotel transfer', 'Ubud sightseeing', 'Kintamani sightseeing', 'South Bali sightseeing', 'West Bali sightseeing', 'Leisure day – optional activities', 'Hotel checkout and airport departure transfer'],
};
const VIETNAM = {
  4: ['Arrival in Vietnam – airport pickup and hotel transfer', 'City sightseeing – confirm city and attractions', 'Full-day excursion – confirm destination', 'Leisure day – optional activities', 'Hotel checkout and airport departure transfer'],
  5: ['Arrival in Vietnam – airport pickup and hotel transfer', 'City sightseeing – confirm city and attractions', 'Full-day excursion – confirm destination', 'Local sightseeing – confirm attractions', 'Leisure day – optional activities', 'Hotel checkout and airport departure transfer'],
  6: ['Arrival in Vietnam – airport pickup and hotel transfer', 'City sightseeing – confirm city and attractions', 'Full-day excursion – confirm destination', 'Local sightseeing – confirm attractions', 'Additional sightseeing – confirm attractions', 'Leisure day – optional activities', 'Hotel checkout and airport departure transfer'],
};

// Nights offered in the Inbound Dubai dropdown: 1 night (2 days) up to 14 nights (15 days).
const DUBAI_MAX_NIGHTS = 14;

// Itinerary for nights without a written template: arrival on day 1, checkout on the last day, blank days between.
function blankDubaiItinerary(nights) {
  const days = nights + 1;
  return Array.from({ length: days }, (_, i) => {
    if (i === 0) return 'Arrival in Dubai – airport pickup and hotel transfer';
    if (i === days - 1) return 'Hotel checkout and airport departure transfer';
    return '';
  });
}

export function packageTemplates(businessType = 'Inbound Dubai', destination = 'Bali') {
  const outbound = businessType === 'Outbound';
  const country = outbound ? destination : 'Dubai';
  const itineraries = outbound ? (destination === 'Vietnam' ? VIETNAM : BALI) : DUBAI;
  const nightsList = outbound ? [4, 5, 6] : Array.from({ length: DUBAI_MAX_NIGHTS }, (_, i) => i + 1);
  return nightsList.map((nights) => {
    const descs = itineraries[nights] || blankDubaiItinerary(nights);
    return {
      id: `${country.toLowerCase()}-${nights}n`,
      label: `${nights + 1} Days / ${nights} ${nights === 1 ? 'Night' : 'Nights'}`,
      nights,
      days: nights + 1,
      templateCountry: country,
      markup: 0,
      outboundFinal: '',
      rows: descs.map((desc, index) => ({
        id: uid('r'), day: `Day ${index + 1}`, desc, rate: '', pax: '',
      })),
    };
  });
}

// A blank package option. Staff add every day of the itinerary themselves.
export function blankVariant(label = 'Package 1') {
  return {
    id: uid('v'),
    label,
    nights: 0,
    days: 1,
    markup: 0,
    outboundFinal: '',
    rows: [{ id: uid('r'), day: 'Day 1', desc: '', rate: '', pax: '', childRate: '', childPax: '' }],
  };
}
