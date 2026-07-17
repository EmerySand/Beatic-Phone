// Prompt suggestions players can roll instead of writing their own.
window.BP = window.BP || {};

BP.PROMPT_IDEAS = [
  "A robot's first day at salsa class",
  'Sneaking snacks into the movies',
  'Elevator music in a haunted hotel',
  'A cowboy duel in a grocery store',
  'Deep-sea rave with jellyfish DJs',
  'Your alarm clock is the final boss',
  "A snail's high-speed police chase",
  "Grandma's secret wrestling career",
  'Dial-up internet falls in love',
  'Penguins planning a heist',
  "The world's most dramatic sandwich",
  'Aliens discover elevator buttons',
  'A vampire doing their taxes',
  'Rush hour on the moon',
  'A very suspicious ice cream truck',
  'Dinosaurs at a tea party',
  'The last slice of pizza escapes',
  'A wizard stuck in traffic',
  'Cats holding a secret meeting at 3am',
  "An astronaut's laundry day",
  'The printer is plotting revenge',
  'A pirate who is afraid of water',
  "Bigfoot's morning jog",
  'A ghost learning to skateboard',
  'The office plant knows too much',
  'A dramatic staring contest',
  'Ninjas at the library',
  'Your GPS has had enough',
  'A duck runs for mayor',
  'Thunderstorm inside a snow globe',
  'The vending machine ate my dollar',
  'A knight ordering fast food',
  'Sharks practicing ballet',
  'The mall at 2am',
  'A superhero who is scared of heights',
  'Bees forming a union',
  'A detective who only solves snack crimes',
  'Rollerblading through a museum',
  'The moon is feeling dramatic tonight',
  "A toaster's dream of flight",
];

BP.randomPromptIdea = function () {
  const list = BP.PROMPT_IDEAS;
  return list[Math.floor(Math.random() * list.length)];
};
