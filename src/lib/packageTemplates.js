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

export function packageTemplates(businessType = 'Inbound Dubai', destination = 'Bali') {
  const outbound = businessType === 'Outbound';
  const country = outbound ? destination : 'Dubai';
  const itineraries = outbound ? (destination === 'Vietnam' ? VIETNAM : BALI) : DUBAI;
  return [4, 5, 6].map((nights) => ({
    id: `${country.toLowerCase()}-${nights}n`,
    label: `${nights} Nights / ${nights + 1} Days`,
    nights,
    days: nights + 1,
    templateCountry: country,
    markup: 0,
    outboundFinal: '',
    rows: itineraries[nights].map((desc, index) => ({
      id: uid('r'), day: `Day ${index + 1}`, desc, rate: '', pax: '',
    })),
  }));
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
