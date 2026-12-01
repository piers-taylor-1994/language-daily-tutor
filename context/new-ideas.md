# New Potential Ideas

This document collects potential product and engineering ideas for future consideration. These are proposals, not implemented features.

## 1. Add a critic pass for roleplay feedback

Before returning a roleplay response, use a second LLM call to review the first model's evaluation of the learner's Korean. The critic should check whether the learner's meaning is understandable, whether the answer is actually incorrect or merely a valid variation, and whether the feedback is accurate, gentle, and appropriate to the scenario and speech level.

Start with one critic pass only when the first model marks an answer `incorrect`. The critic can approve the judgement or revise its severity and feedback—for example, downgrade an understandable but unnatural answer to `awkward`. Keep the tutor's conversational reply intact; have the critic review the evaluation rather than rewriting the whole conversation. If the critic call fails, return the original validated response.

This may reduce overly harsh or pedantic corrections while limiting additional cost and latency compared with running multiple review cycles on every turn.
