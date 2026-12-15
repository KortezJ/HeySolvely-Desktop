export const sampleSession = {
  id: 'sample-study-session',
  isSample: true,
  title: 'Sample session · Introduction to probability',
  summary: `The study group reviewed how to describe uncertainty with a sample space, events, and probabilities. The session focused on reading a question carefully, choosing the right model, and explaining the result in plain language.

## Sample spaces and events

The sample space lists all possible outcomes. For two coin flips, it is HH, HT, TH, and TT. An event is a subset of these outcomes. “Exactly one head” includes HT and TH, so its probability is 2/4 when the flips are independent and the coin is fair.

## Complements

Sometimes it is simpler to count the outcomes that do not satisfy the question. For “at least one head” in three fair flips, the complement is “no heads.” All tails has probability 1/8, so the requested probability is 7/8. Write down the complement before doing the arithmetic.

## Conditional probability

Conditioning changes the set of outcomes under consideration. Given that a fair die shows an even number, the remaining outcomes are 2, 4, and 6. Two of those outcomes are greater than 2, so the conditional probability is 2/3.

## Independence

Independent events do not change one another’s probabilities. Drawing twice without replacement is generally dependent because the first draw changes what remains. Two separate fair coin flips are independent even after seeing the first result.

## Practice to revisit

1. List the outcomes for two dice and find the probability that their sum is 7.
2. Use a complement to find the chance of at least one six in three rolls.
3. Draw a tree diagram for two draws from a bag with three red and two blue counters, without replacement.
4. Explain why disjoint events with positive probability cannot also be independent.

## Before the next session

Write one complete sentence interpreting each answer. Check that the result lies between 0 and 1 and that the denominator reflects any condition in the question. Revisit the two-draw example before starting the next practice set.`,
  transcript: `00:00 · Maya
Let's start with the outcomes before putting any numbers into a formula. What can happen if we flip a coin twice?

00:24 · Jordan
Heads then heads, heads then tails, tails then heads, or tails then tails. I was treating heads then tails and tails then heads as the same thing at first.

00:50 · Maya
That distinction matters because these are ordered flips. Exactly one head happens in two of the four outcomes. If the coin is fair and the flips are independent, each outcome is equally likely.

01:35 · Jordan
What if the question says at least one head instead? Should I list the cases for one head, two heads, and three heads?

02:02 · Maya
You can, but the complement is easier. The only outcome with no heads in three flips is tails three times. Its probability is one eighth, so at least one head has probability seven eighths.

03:11 · Jordan
So “at least one” and “exactly one” are asking about different sets. I'll underline those words before counting.

04:05 · Maya
Now try a conditional example. Suppose we know a die landed on an even number. What is the chance it is greater than two?

04:36 · Jordan
The condition leaves two, four, and six. Four and six work, so the answer is two thirds. I don't use six as the denominator anymore.

05:48 · Maya
Right. For two draws from a bag, ask whether the first result changes the second probability. Without replacement, both the total and possibly the number of matching counters change.

06:20 · Jordan
I'll draw a tree for three red counters and two blue counters. If the first counter is red, the next red branch is two out of four. If the first is blue, that branch is three out of four.

07:42 · Maya
That's the right setup. Multiply along each branch for a specific sequence. Add the branches only when they represent distinct ways to satisfy the event.

08:31 · Jordan
For two dice I’ll write out the ordered pairs that add to seven, then compare that count to all thirty-six possible ordered rolls.

09:16 · Maya
Good. Finish by saying what your result means in words. That’s also a quick check that the event you counted matches the original question.`,
  messages: [
    { id: 'sample-question', role: 'user', content: 'Why does the denominator change in conditional probability?' },
    { id: 'sample-answer', role: 'assistant', content: 'The condition narrows the set of possible outcomes. Count the outcomes that satisfy both the condition and the event, then compare that count with all outcomes that satisfy the condition.' },
  ],
};
