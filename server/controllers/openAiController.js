const { logger } = require("../utils/logger");
const runningProcesses = require("../utils/processTracker"); 
const axios = require('axios');

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Rate limiting configuration
const MAX_RETRIES = 3;
const INITIAL_DELAY = 5000; // 5 seconds
const MAX_DELAY = 30000; // 30 seconds

const analyzeVulnerability = async (vulnerabilityTitle, endpoint, rawNucleiOutput, retryCount = 0) => {
    if (!process.env.OPENAI_API_KEY) {
        logger.error('Missing OpenAI API Key. Please set it in your environment variables.');
        throw new Error('Missing OpenAI API Key. Please set it in your environment variables.');
    }

    logger.info('OpenAI API Key is set, proceeding with request.', { meta: { apiKeyPresent: true } });

    const prompt = `You are a cybersecurity expert. Analyze the following vulnerability and generate a detailed report.
    
    You MUST return the report as a single, valid JSON object. Do NOT include any conversational text, explanations, or markdown code blocks (e.g., \`\`\`json). The JSON must directly contain the following keys and their corresponding values:

    {
    "Title": "same title as it is no change.",
    "Risk Description": "A high-level summary of the risk.",
    "Description": "Explain the vulnerability in detail, including its root cause.",
    "Severity": "Critical|High|Medium|Low|Info",
    "Instances": "Specific affected URLs or components, comma-separated.",
    "Solution": "Actionable steps to mitigate or fix the vulnerability.",
    "Reference": "Provide useful resources, CVEs, or documentation links if available.",
    "Exploitation Steps": "Provide detailed steps for exploiting this issue, including the payload, exploit code, and any preconditions required.",
    "Original Nuclei Output": "The raw output from the nuclei scan for this vulnerability."
    }
    If any information is not available, provide "N/A" or "Unknown" as the value for that field.

    Vulnerability Title: ${vulnerabilityTitle}
    Affected Endpoint: ${endpoint}
    Raw Nuclei Scan Detail: ${rawNucleiOutput}
    `;

    try {
        logger.info('Sending request to OpenAI API.', {
            meta: {
                vulnerabilityTitle,
                endpoint,
                retryCount
            }
        });

        const requestBody = {
            model: 'gpt-4o',
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 1500,
            response_format: { type: "json_object" }
        };

        const response = await axios.post(
            'https://api.openai.com/v1/chat/completions',
            requestBody,
            {
                headers: {
                    'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
                    'Content-Type': 'application/json',
                },
                timeout: 60000,
            }
        );

        logger.info('Received response from OpenAI API.', {
            meta: {
                status: response.status,
                aiRawContent: response.data.choices[0].message.content ? response.data.choices[0].message.content.substring(0, 200) + '...' : '[No Content]'
            }
        });

        let aiResponseContent = response.data.choices[0].message.content;

        let parsedAiData;
        try {
            const jsonMatch = aiResponseContent.match(/```json\n([\s\S]*?)\n```/);
            if (jsonMatch && jsonMatch[1]) {
                aiResponseContent = jsonMatch[1].trim();
            } else {
                aiResponseContent = aiResponseContent.trim();
            }

            parsedAiData = JSON.parse(aiResponseContent);

            if (!parsedAiData["Original Nuclei Output"]) {
                parsedAiData["Original Nuclei Output"] = rawNucleiOutput;
            }

            logger.info('Successfully parsed AI response.', { meta: { parsedDataKeys: Object.keys(parsedAiData) } });

        } catch (parseError) {
            logger.error("ERROR: Failed to parse AI response as JSON.", {
                meta: {
                    parsingError: parseError.message,
                    aiRawOutputThatFailed: aiResponseContent,
                    originalOpenAIResponseData: response.data
                }
            });
            throw new Error(`AI returned non-JSON format or unexpected conversational text: ${aiResponseContent.substring(0, Math.min(aiResponseContent.length, 200))}... (Parsing error: ${parseError.message})`);
        }

        return parsedAiData;

    } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 429 && retryCount < MAX_RETRIES) {
            const backoffDelay = Math.min(
                INITIAL_DELAY * Math.pow(2, retryCount),
                MAX_DELAY
            );

            logger.warn(`Rate limit exceeded. Retrying after ${backoffDelay / 1000} seconds... (Attempt ${retryCount + 1}/${MAX_RETRIES})`);
            await delay(backoffDelay);
            return analyzeVulnerability(vulnerabilityTitle, endpoint, rawNucleiOutput, retryCount + 1);
        }

        logger.error('Error fetching analysis from OpenAI.', {
            meta: {
                errorMessage: err.message,
                responseData: err.response?.data || null,
                statusCode: err.response?.status || null,
                retryCount
            }
        });

        if (axios.isAxiosError(err) && err.response?.data?.error?.message.includes("response_format' of type 'json_object' is not supported with this model")) {
            logger.error("CRITICAL ERROR: OpenAI model does not support 'json_object' response_format. Please update your model to 'gpt-3.5-turbo-0125' or 'gpt-4o'/'gpt-4-turbo'.");
            throw new Error("OpenAI model error: 'json_object' response_format not supported. Update model.");
        }

        if (axios.isAxiosError(err) && err.response?.status === 429) {
            throw new Error('Rate limit exceeded. Maximum retry attempts reached.');
        }

        throw err;
    }
};

module.exports = { analyzeVulnerability };